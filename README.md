# Property Manager

A small, self-hosted property management app for owners who rent out a handful of properties, directly or through real-estate agencies. It tracks properties, leases, tenants, agencies, documents and message threads, and runs entirely on Cloudflare's free tier:

- **Workers**: a single Worker serves the Hono API (`/api/*`) and the React frontend (through Workers Static Assets).
- **D1** (SQLite) holds the data. **R2** stores the documents (contracts, deeds, inspections, …).
- **Cloudflare Access** (Zero Trust) handles authentication.

```
src/            Worker: Hono API (routes/, lib/, auth.ts)
web/            Frontend: React + Vite + TypeScript + Tailwind (builds into dist/)
schema.sql      D1 schema (money in integer cents, ISO-8601 dates)
seed.sql        Sample data for local development
wrangler.jsonc  Worker, assets, D1 and R2 configuration
```

## Requirements

- Node.js 20+ and npm
- A Cloudflare account (the free plan is enough)

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars      # sets DEV_USER_EMAIL=dev@example.com
npm run db:migrate:local            # create tables in the local D1
npm run db:seed:local               # optional: load sample data
npm run dev                         # build the frontend, then run `wrangler dev` on http://localhost:8787
```

Local D1 and R2 are simulated by Wrangler under `.wrangler/state`, so you don't need any cloud resources.
Locally, every request is authenticated as `DEV_USER_EMAIL`, and that user is created on the first request. The first user in an empty database becomes `admin`.

**Hot reload for the frontend:** keep `npm run dev` running, then run `npm run dev:web` in a second terminal and open http://localhost:5173. Vite proxies `/api` to the Worker on port 8787.

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks the Worker and the frontend |
| `npm run build` | Builds the frontend into `dist/` |
| `npm run db:migrate:remote` | Applies `schema.sql` to the production D1 |
| `npm run db:seed:remote` | Loads the sample data into production (usually not wanted) |
| `npm run deploy` | Builds the frontend and deploys the Worker |
| `npm run secrets:push` | Stores every line of `.prod.vars` as a Worker secret |

`schema.sql` uses `CREATE … IF NOT EXISTS`, so it is safe to re-run.

## Configuration

The repo contains nothing specific to a deployment: `wrangler.jsonc` has no IDs and no settings. Your settings live in a git-ignored `.prod.vars` file and are stored in Cloudflare as **Worker secrets**, so they survive every deploy:

```bash
cp .prod.vars.example .prod.vars    # fill it in
npm run secrets:push                # = wrangler secret bulk .prod.vars
```

Re-run `npm run secrets:push` whenever you change the file. Secrets can't be read back from Cloudflare, so `.prod.vars` is your source of truth. None of the values are confidential, so keep a copy wherever is convenient.

| Variable | Default | What it does |
| --- | --- | --- |
| `CF_ACCESS_TEAM_DOMAIN` | (required) | Your Access team domain, e.g. `yourteam.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | (required) | The Access application's Audience (AUD) tag |
| `APP_CURRENCY` | `BRL` | ISO 4217 code used to display amounts, e.g. `USD`, `EUR`, `GBP` |
| `APP_DEFAULT_LOCALE` | `pt-BR` | Interface language for users who haven't picked one: `pt-BR` or `en` |
| `APP_ADJUSTMENT_INDEXES` | (none) | Comma-separated rent adjustment indexes suggested in the lease form, e.g. `IPCA,IGP-M` or `CPI`. A "Fixed" option is always offered |

Users can still switch languages from the app; their choice is remembered in the browser. Invalid display values are ignored (with a warning in the Worker logs) and the defaults are used. To try the display settings locally, add them to `.dev.vars`.

## Deploying to Cloudflare

```bash
# 1. Log in
npx wrangler login

# 2. Create the R2 bucket (the name must match "bucket_name" in wrangler.jsonc)
npx wrangler r2 bucket create property-manager-documents

# 3. Deploy. The first deploy creates the D1 database (or lets you pick an existing one).
npm run deploy

# 4. Create the tables in the remote database
npm run db:migrate:remote
```

You have to enable R2 once in the dashboard before you can create a bucket. Cloudflare may ask for a payment method even though usage within the free tier (10 GB of storage) costs nothing.

Until you finish the next section, the app refuses every request: it won't run without Cloudflare Access.

### Protecting the app with Cloudflare Access

1. In **Zero Trust → Access → Applications**, add a **Self-hosted** application. Its domain should be the Worker's hostname: your custom domain/route, or `property-manager.<your-subdomain>.workers.dev`.
2. Add a policy that allows only your team's emails (for example *Include → Emails*). Access is free for up to 50 users.
3. Put the application's **Audience (AUD) tag** and your **team domain** (`<team>.cloudflareaccess.com`) in `.prod.vars`, along with any display settings (see [Configuration](#configuration)).
4. Run `npm run secrets:push`. Secrets apply immediately; no redeploy is needed.

When both variables are set, the Worker verifies the `Cf-Access-Jwt-Assertion` JWT (RS256 signature against your team's certificates, audience, issuer, expiry) and reads the user's email from it. Requests without a valid token get a `401`.

> **Important:** if these two secrets are missing and `DEV_USER_EMAIL` isn't set either, the Worker refuses every API request with a `500` ("Server authentication is not configured"), so a missing setting fails closed. Never set `DEV_USER_EMAIL` in production: it belongs only in `.dev.vars`, and while it is set (and Access verification is off) the Worker trusts the `Cf-Access-Authenticated-User-Email` header as-is.

## API overview

All endpoints are under `/api` and return JSON. Money is in integer cents and dates are `YYYY-MM-DD`.

| Method & path | Notes |
| --- | --- |
| `GET /me` | Current user |
| `GET /config` | Display settings (currency, default language, adjustment indexes) |
| `GET /dashboard` | KPIs, upcoming renewals (≤ 180 days), recent threads |
| `GET/POST /properties`, `GET/PATCH/PUT/DELETE /properties/:id` | `?q=`, `?status=`; includes the current lease, tenant and agency |
| `GET/POST /agencies`, `…/:id` | `?q=` |
| `GET/POST /tenants`, `…/:id` | `?q=` |
| `GET/POST /leases`, `…/:id` | `?status=&property_id=&tenant_id=&agency_id=&expiring_within_days=&q=`; includes property, tenant and agency names |
| `GET /documents` | `?property_id=&lease_id=&tenant_id=&category=` |
| `POST /documents` | `multipart/form-data`: `file`, `property_id`, optional `lease_id`, `tenant_id`, `category` (max 50 MB) |
| `GET /documents/:id/download` | Streams from R2 (`?inline=1` to view in the browser; only PDF, PNG, JPEG, GIF, WebP and plain text are shown inline, everything else downloads) |
| `DELETE /documents/:id` | Removes the file from R2 and the record from D1 |
| `GET/POST /threads`, `GET/PATCH/DELETE /threads/:id` | `?type=&status=&property_id=&agency_id=&tenant_id=` |
| `GET/POST /threads/:id/messages` | `direction`, `channel`, `external_contact_name`, `occurred_at` (backdating), `attachment_document_id` |

Behaviour worth knowing:

- Properties, tenants and agencies that still have leases (and properties that still have documents) can't be deleted. The API returns `409` with an explanation.
- Saving an **active** lease on a **vacant** property marks the property as `rented`.
- Roles (`admin`/`member`) are stored and shown in the UI, but every signed-in user currently has the same permissions.

## License

[MIT](LICENSE)
