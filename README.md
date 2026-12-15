# Berlin public holiday calendar

This repository contains the source code for [Berlin Holiday Calendar](https://holiday-calendar-berlin.matriphe.net/), which provides subscribable calendars for Berlin public holidays and school holidays. The dates are extracted from [Berlin.de's public and school holidays page](https://www.berlin.de/en/tourism/travel-information/1887651-2862820-public-holidays-school-holidays.en.html). The Worker refreshes the calendars on the first of each month at 05:00 UTC.

`public/openapi.json` is the source for the generated `public/index.html` API reference. The page is regenerated before local development and deployment. The raw spec is available at `/openapi.json`.

## Local development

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

GitHub Actions runs tests and type checking for application changes in pull requests to `main`. After those checks pass, runtime changes pushed or merged to `main` are deployed. Test-only changes run checks without a deployment. Documentation-only changes skip tests and deployment.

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
