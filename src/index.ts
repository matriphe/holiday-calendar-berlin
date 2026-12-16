import { makeCalendar, parseBerlinCalendars } from "./holidays.ts";

interface Env {
  CALENDAR: R2Bucket;
  REFRESH_TOKEN: string;
}

const SOURCE = "https://www.berlin.de/en/tourism/travel-information/1887651-2862820-public-holidays-school-holidays.en.html";
const KEY = "berlin-calendars.json";

async function refresh(env: Env): Promise<number> {
  const response = await fetch(SOURCE, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; BerlinHolidayCalendar/1.0; +https://holiday-calendar-berlin.matriphe.net)",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9,de;q=0.8",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Berlin.de returned HTTP ${response.status}`);
  const { publicHolidays, schoolHolidays } = parseBerlinCalendars(await response.text());
  const statutoryHolidays = publicHolidays.filter(({ name }) => !name.endsWith("(Half Day)"));
  const years = new Set(statutoryHolidays.map(({ start }) => start.slice(0, 4)));
  if (!years.size || statutoryHolidays.length !== years.size * 10 || !schoolHolidays.length) {
    throw new Error(
      `Unexpected Berlin.de holiday data (years: ${[...years].sort().join(", ") || "none"}; ` +
      `public events: ${statutoryHolidays.length}; school events: ${schoolHolidays.length}); stored calendars were left unchanged.`,
    );
  }
  const generatedAt = new Date();
  const calendars = JSON.stringify({
    public: makeCalendar("Berlin Public Holidays", publicHolidays, generatedAt),
    school: makeCalendar("Berlin School Holidays", schoolHolidays, generatedAt),
  });
  await env.CALENDAR.put(KEY, calendars, {
    httpMetadata: { contentType: "application/json; charset=utf-8" },
  });
  return publicHolidays.length + schoolHolidays.length;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const calendarKey = url.pathname === "/public-holiday.ics" ? "public" : url.pathname === "/school-holiday.ics" ? "school" : null;
    if (request.method === "GET" && calendarKey) {
      const object = await env.CALENDAR.get(KEY);
      if (!object) return new Response("Calendar has not been generated yet. Trigger POST /refresh.", { status: 404 });
      const calendars = JSON.parse(await object.text()) as Record<string, string>;
      return new Response(calendars[calendarKey], {
        headers: {
          "Content-Type": "text/calendar; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }
    if (request.method === "POST" && url.pathname === "/refresh") {
      if (!env.REFRESH_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.REFRESH_TOKEN}`) {
        return new Response("Unauthorized", { status: 401 });
      }
      try {
        const count = await refresh(env);
        return Response.json({ updated: true, events: count });
      } catch (error) {
        console.error("Calendar refresh failed", error instanceof Error
          ? { name: error.name, message: error.message, stack: error.stack }
          : { message: String(error) });
        return Response.json({ error: "Refresh failed; existing calendar was preserved." }, { status: 502 });
      }
    }
    return new Response("Not found", { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(refresh(env));
  },
};
