# Berlin public holiday calendar

Cloudflare Worker that refreshes Berlin.de's public holidays and school holidays into one R2 object. It runs on the first of each month at 05:00 UTC and accepts a token-protected `POST /refresh` for manual updates.

`public/openapi.json` is the source for the generated `public/index.html` API reference. The page is regenerated before local development and deployment. The raw spec is available at `/openapi.json`.

## Local development

Requires Docker and Docker Compose. Run the Worker with local simulated R2 (no Cloudflare account required):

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

GitHub Actions runs tests and type checking for application changes in pull requests to `main`. After those checks pass, runtime changes pushed or merged to `main` are deployed to Cloudflare and published as a patch GitHub release. Test-only changes run checks without a deployment or release. Documentation-only changes skip tests and deployment.

Add these repository secrets under **Settings → Secrets and variables → Actions** for deployment:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

The release job uses the workflow's `GITHUB_TOKEN` and does not need another secret.

For a manual refresh while the local Worker is running:

```sh
curl -X POST http://localhost:8787/refresh \
  -H 'Authorization: Bearer local-test-token'
```

The local R2 state persists in a Docker volume and is separate from production.

## Deploy

Requires Wrangler login and an existing Cloudflare R2 bucket named `holiday-calendar-berlin`.

```sh
npm install
npx wrangler login
npx wrangler r2 bucket create holiday-calendar-berlin
npx wrangler secret put REFRESH_TOKEN
npm run deploy
```

After deploying, run the first refresh manually:

```sh
curl -X POST https://holiday-calendar-berlin.<your-account>.workers.dev/refresh \
  -H 'Authorization: Bearer <the REFRESH_TOKEN you configured>'
```

Subscribe separately to `https://holiday-calendar-berlin.<your-account>.workers.dev/public-holiday.ics` and `https://holiday-calendar-berlin.<your-account>.workers.dev/school-holiday.ics`. The actual account subdomain appears in the Wrangler deploy output. The monthly cron keeps both feeds up to date.

## Checks

```sh
npm test
npm run docs:build
```
