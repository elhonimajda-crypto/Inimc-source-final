# LNIMC delivery

- [x] Bilingual dashboard, nine pages, and responsive navigation.
- [x] Six deterministic agents, orchestrator, audit trail and approval workflow.
- [x] Voice and vision assistant (Lovable AI gateway) with human-confirmed field reports.
- [x] Live sources: NASA FIRMS (needs `NASA_FIRMS_MAP_KEY`), GDACS, Open-Meteo 7-day forecast, Copernicus GloFAS discharge.
- [x] Real OpenStreetMap map: GPS location, place search, coordinates, layers, popups, risk zones, filters by city / type / severity / date, refresh every 5 minutes without reload.
- [x] Honest source status (Connected / Disconnected / Delayed / Error); demo data off by default.
- [x] Documented flood/weather levels and cyber risk score (`docs/methodology.md`).
- [ ] Database, accounts, roles and MFA (Lovable Cloud) — `docs/lovable-prompts.md` steps 1–2.
- [ ] Stored history, scheduled ingestion, 5-minute cyber cycle, Wazuh webhook — step 3.
- [ ] Integrations page for servers and routers — step 4 and `docs/wazuh-setup.md`.
- [ ] Reports, backups and health checks — step 5.
