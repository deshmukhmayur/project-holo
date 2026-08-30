# Research exchange rate APIs

Type: research
Status: resolved

## Question

Investigate free and low-cost exchange rate APIs suitable for a household tool. Recommend one and specify how to integrate it optionally (manual rate entry as the default, live fetch as progressive enhancement).

Research targets:

1. **Free tier APIs**: exchangerate.host, Open Exchange Rates, ExchangeRate-API, Frankfurter, CurrencyFreaks. Compare:
   - Free tier limits (requests/month)
   - Does it require an API key?
   - Supported currency pairs (INR/USD is the critical one)
   - Data freshness (daily? hourly? real-time?)
   - Reliability and uptime history

2. **Integration pattern**: How should Holo consume this? A background fetch that updates the `exchange_rates` table? A one-shot "Fetch latest" button in the UI that calls the API and stores the result? The user said "fetch current conversion values as needed" — does "as needed" mean on-demand or scheduled?

3. **Fallback**: What happens when the API is down or rate-limited? Stale rates are better than zero rates. Should the last-known rate persist until a successful fetch?

4. **Cost**: If the free tier is too restrictive for even a household tool, what's the cheapest paid tier?

Deliverable: a brief research note (can be attached to the ticket as a comment) recommending an API, its constraints, and the integration pattern.

## Answer

### Recommendation: Frankfurter (`api.frankfurter.dev`)

- **No API key** — zero onboarding friction, just `fetch()` the URL
- **No quota** — anti-abuse rate limit only, won't trigger from a manual "Fetch latest" button
- **Any base currency** — `GET /v2/rate/USD/INR` returns `{"base":"USD","target":"INR","rate":83.45,"date":"2026-08-30"}`
- **Open source + self-hostable** — Docker image available, can run on the Pi if the public instance ever goes down
- **Historical data** — rates back to 1948, useful for backfilling old transactions

Runner-up: ExchangeRate-API open-access (`open.er-api.com`) — also no key, but requires attribution and has a deprecation field (`time_eol`).

### Integration pattern

- **Schema**: single-row `exchange_rates` table with a seed rate so the app always has a value to show
- **`POST /api/exchange-rates`** (amended by ticket 04): with a `rate` in the body, sets a manual rate; empty body fetches from Frankfurter, updates the row, and returns the rate. On fetch failure, returns the last-known rate with a warning. `GET /api/exchange-rates` is the read endpoint (ticket 04's naming for the old `/api/current-rate` idea)
- **UI**: a "Fetch latest rate" button in settings. No cron, no background polling, no startup fetch
- **Fallback**: last-known rate persists indefinitely until a successful fetch. The seed insert (`INSERT OR IGNORE`) guarantees a rate exists on first boot