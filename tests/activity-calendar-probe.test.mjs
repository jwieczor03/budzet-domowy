import { test } from "node:test";
import assert from "node:assert/strict";
import { renderCalendar } from "../scripts/aktywnosc/calendar-probe.mjs";
import { calendarForEntries } from "../server/activity-calendar.mjs";
const event = {
  id: "trening",
  kind: "activity",
  title: "Siłownia, A",
  start: "2027-03-27T18:00",
  end: "2027-03-27T19:00",
  sequence: 0,
};
const input = { updatedAt: "2026-12-12T12:00:00Z", events: [event] };
test("Eksport pojedynczej aktywności zawiera tylko wybrane wydarzenie", () => {
  const result = calendarForEntries(
    [
      {
        id: "trening",
        title: "Siłownia, A",
        date: "2027-03-29",
        time: "18:30",
        duration: 45,
      },
    ],
    input.updatedAt,
    3,
  );
  assert.equal(result.match(/BEGIN:VEVENT\r\n/g)?.length, 1);
  assert.match(result, /UID:activity-trening@aktywnosc-proba\.local/);
  assert.match(
    result,
    /SEQUENCE:3\r\nDTSTART;TZID=Europe\/Warsaw:20270329T183000/,
  );
  assert.match(result, /DURATION:PT45M\r\nSUMMARY:Siłownia\\, A/);
  assert.match(result, /TRIGGER:-PT15M/);
  assert.doesNotMatch(result, /RRULE:FREQ=DAILY/);
});
test("Eksport planu mieści 30 oddzielnych terminów w jednym kalendarzu", () => {
  const entries = Array.from({ length: 30 }, (_, index) => ({
    id: `trening-${index + 1}`,
    title: `Trening ${index + 1}`,
    date: `2027-04-${String(index + 1).padStart(2, "0")}`,
    time: index % 2 === 0 ? "18:30" : "07:15",
    duration: 45,
  }));
  const calendar = calendarForEntries(entries, input.updatedAt, 3);
  assert.equal(calendar.match(/BEGIN:VCALENDAR\r\n/g)?.length, 1);
  assert.equal(calendar.match(/BEGIN:VEVENT\r\n/g)?.length, 30);
  assert.equal(calendar.match(/TRIGGER:-PT15M\r\n/g)?.length, 30);
  assert.match(calendar, /DTSTART;TZID=Europe\/Warsaw:20270401T183000/);
  assert.match(calendar, /DTSTART;TZID=Europe\/Warsaw:20270430T071500/);
  assert.match(calendar, /UID:activity-trening-30@aktywnosc-proba\.local/);
  assert.doesNotMatch(calendar, /RRULE:FREQ=DAILY/);
});
test("Próba zachowuje lokalną godzinę i alarm przed aktywnością", () => {
  const result = renderCalendar(input);
  assert.match(result, /DTSTART;TZID=Europe\/Warsaw:20270327T180000/);
  assert.match(result, /TRIGGER:-PT15M/);
  assert.match(result, /SUMMARY:Siłownia\\, A/);
  assert.match(result, /BEGIN:VTIMEZONE/);
  assert.equal(result, renderCalendar(input));
});
test("Zamiana zachowuje UID, choroba usuwa wydarzenie", () => {
  const moved = renderCalendar({
    ...input,
    events: [
      {
        ...event,
        start: "2027-03-29T18:00",
        end: "2027-03-29T19:00",
        sequence: 1,
      },
    ],
  });
  assert.match(moved, /UID:trening@aktywnosc-proba.local/);
  assert.match(moved, /SEQUENCE:1/);
  assert.doesNotMatch(
    renderCalendar({ ...input, events: [{ ...event, skipped: true }] }),
    /BEGIN:VEVENT/,
  );
});
test("Suplement ma alarm w chwili wydarzenia; duplikaty są odrzucane", () => {
  assert.match(
    renderCalendar({
      ...input,
      events: [{ ...event, kind: "supplement", daily: true }],
    }),
    /RRULE:FREQ=DAILY\r\nBEGIN:VALARM[\s\S]*TRIGGER:-PT0M/,
  );
  assert.throws(() => renderCalendar({ ...input, events: [event, event] }));
  assert.throws(() =>
    renderCalendar({
      ...input,
      events: [{ ...event, start: "2027-02-30T12:00" }],
    }),
  );
});
test("kanał planu aktualizuje zamianę i pomija chorobę, zachowując UID", async () => {
  const { calendarForState } = await import("../server/activity-calendar.mjs");
  const entries = [
    {
      id: "one",
      date: "2027-03-27",
      time: "18:00",
      duration: 60,
      title: "Siłownia",
    },
    {
      id: "two",
      date: "2027-03-29",
      time: "19:00",
      duration: 30,
      title: "Spacer",
    },
  ];
  const first = calendarForState(
    {
      entries,
      illness: [],
      supplements: { creatine: "08:00", protein: "20:00" },
    },
    "2026-12-12T12:00:00Z",
    1,
  );
  assert.match(first, /UID:activity-one@aktywnosc-proba.local/);
  assert.match(first, /DTSTART;TZID=Europe\/Warsaw:20270327T180000/);
  assert.match(first, /TRIGGER:-PT15M/);
  assert.match(first, /RRULE:FREQ=DAILY/);
  const moved = calendarForState(
    {
      entries: [
        { ...entries[0], date: "2027-03-29" },
        { ...entries[1], date: "2027-03-27" },
      ],
      illness: ["2027-03-27"],
    },
    "2026-12-13T12:00:00Z",
    2,
  );
  assert.match(moved, /UID:activity-one@aktywnosc-proba.local/);
  assert.match(moved, /DTSTART;TZID=Europe\/Warsaw:20270329T180000/);
  assert.doesNotMatch(moved, /UID:activity-two@/);
});
test("czas trwania uwzględnia przejście na czas letni i zimowy", async () => {
  const { addWarsawMinutes } = await import("../server/warsaw-time.mjs");
  assert.equal(addWarsawMinutes("2027-03-28T01:30", 60), "2027-03-28T03:30");
  assert.equal(addWarsawMinutes("2027-10-31T01:30", 180), "2027-10-31T03:30");
  assert.throws(() => addWarsawMinutes("2027-03-28T02:30", 60));
});
test("tekst wydarzenia nie może wstrzyknąć dodatkowego pola kalendarza", () => {
  const ics = renderCalendar({
    updatedAt: "2026-12-12T12:00:00Z",
    events: [
      {
        id: "safe",
        kind: "activity",
        title: "Trening\r\nBEGIN:VEVENT",
        start: "2027-01-01T10:00",
        end: "2027-01-01T11:00",
        sequence: 0,
      },
    ],
  });
  assert.equal(
    ics.split("\r\n").filter((line) => line === "BEGIN:VEVENT").length,
    1,
  );
  assert.match(ics, /SUMMARY:Trening\\nBEGIN:VEVENT/);
  assert.doesNotMatch(ics, /\r\nBEGIN:VEVENT\r\nBEGIN:VEVENT/);
});
