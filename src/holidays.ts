export interface CalendarEvent {
  start: string;
  end: string;
  name: string;
  startTime?: string;
  endTime?: string;
}

export interface BerlinCalendars {
  publicHolidays: CalendarEvent[];
  schoolHolidays: CalendarEvent[];
}

const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";
const PUBLIC_NAMES = new Set([
  "New Year's Day",
  "International Women's Day",
  "Good Friday",
  "Easter Monday",
  "Labour Day",
  "Ascension Day",
  "Whit Monday",
  "Day of German Unity",
  "Christmas Day",
  "Boxing Day",
]);
// shortcut: accept Berlin's ten known statutory holidays; update this set if the law or source labels change.
const SCHOOL_NAMES = /^(?:Christmas holidays(?: \d{4}\/\d{2})?|Winter holidays|Easter holidays|No classes|Pentecost holiday|Summer holidays|Autumn holidays)$/i;

function htmlText(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function dateList(value: string): string[] {
  const found = [...value.matchAll(new RegExp(`(${MONTHS})\\s+(\\d{1,2})(?:,\\s*(\\d{4}))?`, "gi"))];
  return found.map((match, index) => {
    const month = new Date(`${match[1]} 1, 2000 UTC`).getUTCMonth();
    const day = Number(match[2]);
    const nextYear = found.slice(index + 1).find((date) => date[3])?.[3];
    const previousYear = found.slice(0, index).reverse().find((date) => date[3])?.[3];
    let year = Number(match[3] || nextYear || previousYear);
    if (!match[3] && !nextYear && !previousYear) return "";
    if (!match[3] && nextYear && found[index + 1]) {
      const nextMonth = new Date(`${found[index + 1][1]} 1, 2000 UTC`).getUTCMonth();
      const nextDay = Number(found[index + 1][2]);
      if (month * 100 + day > nextMonth * 100 + nextDay) year--;
    }
    const parsed = new Date(Date.UTC(year, month, day));
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month || parsed.getUTCDate() !== day) return "";
    return parsed.toISOString().slice(0, 10);
  }).filter(Boolean);
}

export function parseBerlinCalendars(html: string): BerlinCalendars {
  const publicHolidays = new Map<string, CalendarEvent>();
  const schoolHolidays = new Map<string, CalendarEvent>();
  for (const [, row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([, cell]) => htmlText(cell));
    if (cells.length < 2) continue;
    const name = cells[0];
    const dates = dateList(cells.slice(1).join(" "));
    if (!dates.length) continue;
    if (PUBLIC_NAMES.has(name)) {
      publicHolidays.set(`${dates[0]}:${name}`, { start: dates[0], end: addDays(dates[0], 1), name });
    } else if (SCHOOL_NAMES.test(name)) {
      schoolHolidays.set(`${dates[0]}:${name}`, { start: dates[0], end: addDays(dates.at(-1)!, 1), name });
    }
  }
  const years = new Set([...publicHolidays.values(), ...schoolHolidays.values()].map(({ start }) => start.slice(0, 4)));
  for (const year of years) {
    for (const [monthDay, name] of [["12-24", "Christmas Eve (Half Day)"], ["12-31", "New Year's Eve (Half Day)"]] as const) {
      const start = `${year}-${monthDay}`;
      publicHolidays.set(`${start}:${name}`, {
        start, end: addDays(start, 1), name, startTime: "12:00:00", endTime: "00:00:00",
      });
    }
  }
  return {
    publicHolidays: [...publicHolidays.values()].sort((a, b) => a.start.localeCompare(b.start)),
    schoolHolidays: [...schoolHolidays.values()].sort((a, b) => a.start.localeCompare(b.start)),
  };
}

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function makeCalendar(name: string, events: CalendarEvent[], now = new Date()): string {
  if (!events.length) throw new Error(`No ${name.toLowerCase()} were parsed; refusing to replace the stored calendars.`);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Berlin Holiday Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${name}`,
    "X-WR-TIMEZONE:Europe/Berlin",
    `X-WR-CALDESC:${name === "Berlin School Holidays" ? "School holidays" : "Public holidays"} in Berlin`,
  ];
  for (const event of events) {
    const startDate = event.start.replace(/-/g, "");
    const endDate = event.end.replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${name.toLowerCase().replace(/\s+/g, "-")}-${startDate}@holiday-calendar-berlin`,
      `DTSTAMP:${stamp}`,
      event.startTime ? `DTSTART;TZID=Europe/Berlin:${startDate}T${event.startTime.replace(/:/g, "")}` : `DTSTART;VALUE=DATE:${startDate}`,
      event.endTime ? `DTEND;TZID=Europe/Berlin:${endDate}T${event.endTime.replace(/:/g, "")}` : `DTEND;VALUE=DATE:${endDate}`,
      "CLASS:PUBLIC",
      `CREATED:${stamp}`,
      `DESCRIPTION:${name === "Berlin School Holidays" ? "School holiday in Berlin" : "Public holiday in Berlin"}`,
      `LAST-MODIFIED:${stamp}`,
      "SEQUENCE:0",
      "STATUS:CONFIRMED",
      `SUMMARY:${escapeIcs(event.name)}`,
      `CATEGORIES:${name}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
