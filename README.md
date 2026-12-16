# Berlin Public Holiday Calendar

This repository contains the source code for [Berlin Holiday Calendar](https://holiday-calendar-berlin.matriphe.net/), which provides subscribable calendars for Berlin public holidays and school holidays. The dates are extracted from [Berlin.de's public and school holidays page](https://www.berlin.de/en/tourism/travel-information/1887651-2862820-public-holidays-school-holidays.en.html). The Worker refreshes the calendars on the first of each month at 05:00 UTC.

API documentation: [Berlin Holiday Calendar API](https://holiday-calendar-berlin.matriphe.net/api.html).

The public holiday calendar also marks Christmas Eve (December 24) and New Year's Eve (December 31) from 12:00 noon Berlin time as half-day events. This is a calendar convention, not a Berlin statutory holiday: the [official holiday list](https://www.berlin.de/sen/inneres/buerger-und-staat/verfassungs-und-verwaltungsrecht/artikel.1435639.php) does not include these dates. Time off may depend on the employer or collective agreement ([IG Metall](https://www.igmetall.de/service/ratgeber/muss-ich-heiligabend-und-silvester-arbeiten)). These entries are added for each year found in the Berlin.de holiday data.

## Local Development

Requires Docker and Docker Compose. Run the Worker with locally simulated R2 storage; no external account is required:

```sh
docker compose up --build worker
```

Trigger the scheduled refresh locally, then read the generated calendar:

```sh
curl "http://localhost:8787/cdn-cgi/local/scheduled"
curl "http://localhost:8787/public-holiday.ics"
curl "http://localhost:8787/school-holiday.ics"
```

Or run parser/calendar tests in the same Docker image:

```sh
docker compose run --build --rm test
```

For a manual refresh while the local Worker is running:

```sh
curl -X POST http://localhost:8787/refresh \
  -H 'Authorization: Bearer local-test-token'
```

The local R2 state persists in a Docker volume and is separate from production.

## Checks

```sh
npm test
npm run docs:build
```
