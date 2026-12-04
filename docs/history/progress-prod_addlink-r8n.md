# Progress — prod_addlink-r8n

prod_auth side step: `queue_switchboard_sb_setup` sends `vault` and `domain`, so a vaulted add by link can be issued.
Goal kept in view: a link only asks for a vaulted add; Alex's PIN in the Teller still approves it.

## What Switchboard's sb_setup reads (switchboard main ba1fada, helper/lib/core.mjs planSbSetup)
- Per org: `vault` (boolean) and `domain` (My Domain name: `acme` or `acme--uat.sandbox`). No payload-level keys.
- `vault: true` and `domain` are for `org add` only; `domain` needs `vault: true`; `vault: true` refuses `cli_deploy: true`.
- `vault` absent or false by link: sb treats the add as `--unsecure`.
- A vaulted add by link is a sandbox's (type developer, developer_pro, partial or full). Production is refused by the
  helper (type) and again by sb after the Teller if the Vault says production.

## s1 (2026-12-04): stopped before editing. Scope too narrow.
Claimed the four scoped files; edited only this file. Three things the step needs are outside its scope:
1. Database: `switchboard_actions_sb_setup_payload` (220, live per the snapshot) refuses any org key other than
   alias, type, level, login, cli_deploy, shared. A payload with `vault` would be refused at queue time. Needs a
   migration and a test script.
2. `supabase/functions/mcp/index.ts`: the tool's schema and description (org keys, REQUIRED list) live there.
3. `src/switchboard/ApprovePage.jsx` `sbLines`: the approve page lists each org's settings and never shows the place.

Finding for Alex's test: commondefense-actblue is production (org 00DWD00000Eg4aD2AR, the same org as actblue). By
link, production is refused, so a vaulted add by link of it cannot run as a renewal. A vaulted sandbox is needed.

## Next step's scope (s2, proposed)
- create: supabase/migrations/_pending_prod_addlink-r8n_sb_setup_vault.sql, supabase/tests/prod_addlink-r8n/1_sb_setup_vault_test.sql
- update: supabase/functions/_shared/tools/switchboard.ts, supabase/functions/_shared/tools/switchboard.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, src/switchboard/ApprovePage.jsx, src/switchboard/ApprovePage.test.jsx, docs/progress-prod_addlink-r8n.md
- delete: nothing
- deploy: mcp function (after the migration is applied)
- SQL: one migration (db:table:switchboard_actions, db:deploy at that step), one test script
- Estimated run: 2h
