# Prompts for Lovable: database, accounts and scheduled jobs

Lovable manages this project's database, accounts and secrets. Paste the prompts below into the project chat **one at a time, in order**. Wait for each one to finish and check it before sending the next.

What is already built, so Lovable must not rebuild it:

- **Live data feeds.** NASA FIRMS, GDACS, Open-Meteo and GloFAS, in `src/lib/sources/`.
- **The map.** `src/components/lnimc/LibyaMap.tsx`.
- **The cyber risk method.** `src/lib/cyber/risk.ts`.
- **The voice assistant.** `src/lib/assistant/`.
- **Documentation.** The method is in `docs/methodology.md`.

---

## Step 0: secrets (no code)

In **Settings → Secrets**, add:

- `NASA_FIRMS_MAP_KEY`. Get it free with your email at https://firms.modaps.eosdis.nasa.gov/api/map_key/
- `OPENWEATHER_API_KEY` (optional)
- For the intelligence agent's Facebook pages (optional; news feeds work without it):
  - `META_ACCESS_TOKEN`: a token from a Meta developer app that Meta approved for **Page Public Content Access**.
  - `OSINT_FACEBOOK_PAGES`: the public pages to follow, separated by commas, each as `Name|page-id-or-username|tier`. The tier is `official`, `press` or `social` (default `social`). Example: `Ministry of Interior|LibyaMOI|official, Libya Observer|libyaobserver|press`.
- `OSINT_RSS_FEEDS` (optional): extra RSS news feeds, in the same `Name|url|tier` format.

Then publish. NASA FIRMS turns **Connected** in Settings → Data source connections.

---

## Step 1: database (Lovable Cloud)

```
Enable Lovable Cloud for this project and create the database below with a migration. Use PostgreSQL with the PostGIS extension. Do not change the existing UI or the files in src/lib/sources, src/lib/cyber and src/lib/assistant.

Tables (all with id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), and organization_id uuid references organizations(id) for tenant separation unless noted):
- organizations (id, name)
- roles (id text primary key: 'super_admin','security_analyst','environmental_analyst','viewer'; description)
- permissions (id text primary key, description) and role_permissions (role_id, permission_id)
- user_roles (user_id uuid references auth.users, organization_id, role_id) — roles live here, never on profiles
- profiles (id uuid primary key references auth.users, full_name, organization_id, mfa_required boolean default false)
- data_sources (key text unique: 'firms','gdacs','open-meteo','wazuh'; name; status text check in ('Connected','Disconnected','Delayed','Error'); last_checked_at; last_success_at; last_error text)
- ingestion_jobs (source_key, started_at, finished_at, status text check in ('running','success','error'), records_in int, records_new int, error text)
- wildfire_events (external_id text, organization_id, geom geography(Point,4326), observed_at, imported_at, updated_at, satellite, confidence, frp numeric, severity, region, raw jsonb, unique(organization_id, external_id))
- flood_events (external_id, kind text check in ('observed','official-warning','forecast'), geom geography(Point,4326), area geography(Polygon,4326) null, level text check in ('low','medium','high','critical'), issued_at, valid_until, observed_at, imported_at, provider, raw jsonb, unique(organization_id, external_id))
- weather_forecasts (place text, geom geography(Point,4326), issued_at, valid_until, current jsonb, daily jsonb, level, reasons jsonb)
- geographic_alerts (event_table text, event_id uuid, level, geom geography(Point,4326), radius_km numeric, message, created_at, acknowledged_by uuid null, acknowledged_at null)
- devices (name, kind text check in ('linux','windows','mikrotik','cisco','fortinet','other'), address inet, location geography(Point,4326) null, criticality int check 1-5 default 3, authorized_by uuid references auth.users, authorized_at timestamptz not null, notes)
- device_connections (device_id, method text check in ('wazuh-agent','syslog','snmpv3','wazuh-api','rest'), secret_name text — the NAME of a secret in Secrets, never the value; read_only boolean default true check (read_only = true); last_seen_at, status, last_error)
- security_events (device_id null, external_id, rule_level int, rule_id, description, src_ip inet null, observed_at, received_at, raw jsonb, unique(organization_id, external_id))
- cyber_incidents (title, severity int 0-10, evidence text check in ('confirmed','corroborated','single-source','unverified'), exploitability numeric 0-1, controls numeric 0-1, status text check in ('open','investigating','resolved'), assigned_to uuid null, opened_at, resolved_at null, event_ids uuid[])
- risk_assessments (computed_at, score int 0-100, open_incidents int, devices_connected int, method_version text, inputs jsonb)
- notifications (user_id, level, title, body, link, read_at null)
- audit_logs (actor_id uuid null, actor_kind text check in ('user','agent','system'), action, target_table, target_id, details jsonb, created_at) — insert-only: no update or delete policy for anyone

Indexes: GIST on every geom/area column; btree on (organization_id, observed_at desc) for event tables; on (source_key, started_at desc) for ingestion_jobs; on (computed_at desc) for risk_assessments.

Security:
- Enable RLS on every table. Create a security-definer function has_role(_user uuid, _role text) and org_of(_user uuid).
- Viewers: select only, within their organization. environmental_analyst: also write wildfire/flood/weather/geographic_alerts acknowledgements. security_analyst: also write security_events, cyber_incidents. super_admin: everything in their organization, including devices, device_connections, user_roles.
- audit_logs: insert by authenticated users and the service role; select by super_admin only.
Retention: a scheduled function deletes security_events older than 180 days, ingestion_jobs older than 90 days, and weather_forecasts older than 30 days (keep wildfire_events, flood_events, cyber_incidents, risk_assessments and audit_logs).
Seed: the four roles, the data_sources rows, and one organization "LNIMC".
```

Check after this step: the tables are visible in Lovable → Cloud → Database, and RLS is on for every table.

---

## Step 2: accounts and permissions

```
Add real authentication with Lovable Cloud (Supabase Auth): sign-up with email verification, sign-in, sign-out, password reset, and session handling. Require TOTP MFA for users with the super_admin role. New users get the 'viewer' role in the LNIMC organization; only a super_admin can change roles, from a new Settings → Users page. Protect every route except the sign-in pages, and check the role on the server in every server function (getLiveData stays readable by any signed-in user; askAssistant requires any signed-in user). Write an audit_logs row for sign-in, role changes, device changes and approvals. Keep the current design and the bilingual Arabic/English UI.
```

Check after this step: create an account, confirm it by email, sign in, and confirm that a viewer cannot open Settings → Users.

---

## Step 3: storage and scheduled jobs

```
Persist the live data that src/lib/sources/live.functions.ts already collects:
1. A server function ingestEnvironmental() that calls collectLiveData({ firmsKey: process.env.NASA_FIRMS_MAP_KEY }), upserts wildfire_events, flood_events (GDACS as 'official-warning', forecasts as 'forecast') and weather_forecasts by external_id (no duplicates), updates data_sources status, writes an ingestion_jobs row, and inserts geographic_alerts + notifications for new High-severity events within the monitored area. Run it with pg_cron + pg_net every 3 hours (at least daily), calling a server route protected by the secret LNIMC_CRON_TOKEN.
2. A server function runCyberCycle() every 5 minutes (pg_cron): pull new alerts from the Wazuh API if WAZUH_API_URL is set (read-only user), insert security_events, update device_connections.last_seen_at/status, group events into cyber_incidents, compute the score with summarize logic from src/lib/cyber/risk.ts using the stored evidence/criticality/exploitability/controls, insert a risk_assessments row, and notify super_admin and security_analyst users when the score crosses 70 or a rule_level ≥ 12 arrives. Log success or failure per device.
3. A server route POST /api/ingest/wazuh that accepts Wazuh integration webhooks (rule level ≥ 10) instantly, authenticated by the header Authorization: Bearer LNIMC_INGEST_TOKEN, with rate limiting, and inserts into security_events.
4. Switch the store (src/components/lnimc/store.tsx) to read events from the database and subscribe with Supabase Realtime, keeping the 5-minute refresh as a fallback. Keep the Connected/Disconnected/Delayed/Error rules from docs/methodology.md.
Retry each external call once, log errors to ingestion_jobs, and never let one failing source stop the others.
```

---

## Step 4: integrations page

```
Add a page Settings → Integrations (super_admin only) to register monitored devices: name, type (Linux Server, Windows Server, MikroTik Router, Cisco Router, Fortinet Firewall, Other), address, location on the map, asset criticality 1–5, connection method (Wazuh agent, Syslog via Wazuh, SNMPv3 via Wazuh, Wazuh API, REST), and the NAME of the secret that holds its credentials (the value is entered in Lovable Secrets, never in the database). Require a checkbox "This organization is authorized to monitor this device" before saving, and store who authorized it and when. Add a "Test connection" button that, for Wazuh-based methods, asks the Wazuh API whether the agent or syslog source reported in the last 10 minutes and shows Connected only if it did. Never send configuration commands to devices.
```

---

## Step 5: reports and backups

```
Add a Reports page section that generates an Arabic/English PDF and JSON report for a chosen date range: fires, flood warnings and forecasts, cyber risk trend (from risk_assessments) and open incidents. Enable daily database backups in Lovable Cloud and add a /api/health route that returns the status of the database, each data source and the last cron runs.
```
