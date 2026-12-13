<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep six deterministic agents in independent modules and combine their structured outputs through the orchestrator; parallel domain analysis remains independently auditable.
- Validate all events against the bundled Libya polygon before displaying them, and assign operational regions centrally; never rely on a bounding box alone.
- Load Leaflet only through a lazy component behind ClientOnly; browser-only map imports must not enter SSR.
- Live data comes only from real sources in `src/lib/sources/` (server-side, cached, one retry). Every event carries its `kind` (observed, official-warning, forecast, field-report, security, open-source, simulated) and provider; never show a forecast or sample as an observation. Sample events appear only in Demo mode.
- Open-source intelligence (`src/lib/osint/`) reads public news feeds and public Facebook pages through Meta's official Graph API only: no scraping, no personal profiles or groups, and no data about private individuals. Its recommendations are for human review and never trigger alerts or actions by themselves.
- A source is "Connected" only after a successful request; otherwise Delayed, Error or Disconnected (see `docs/methodology.md`).
- Until the database phase (`docs/lovable-prompts.md`), imports, field reports and audit records are session-scoped; do not imply durable or authenticated storage.
- Use shared bilingual monitoring state and separate content routes for the nine dashboard sections; all pages receive unique head metadata.
