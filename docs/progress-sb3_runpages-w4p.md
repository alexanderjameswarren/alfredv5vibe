# Progress: sb3_runpages-w4p (Switchboard 3.0, phase 7b data runs: three small fixes in alfred-v5)

Build thread under the Switchboard 3.0 Project. alfred-v5 only; the switchboard repo is another thread's.

| Step | Work | Est | DB items | State |
|---|---|---|---|---|
| s1 | read-only plan | 8m | | done |
| s2 | build all three with tests: queue backstop SQL (pending, not queued), runner retry, D10 | 25m | | done, not committed |
| s3 | claim, number the migration (268), live md5 against 267, count queued multi undos | 5m | db:fn:switchboard_queue_run_request, db:deploy, db:migration:268 | done |
| s3b | write 268_multi_undo.sql, NNN to 268 in the test, delete the _pending_ file, queue both, deploy switchboard-runner | 15m + approvals | the same, held from s3 | done; SQL queued, not yet approved |
| s4 | follow-ups: the test result, claims released after the Checkpoint, the guard's false positive | 5m | | not run as its own step: the Checkpoint (8b6c4d5) released the db: claims; the 268 test result is read in s6 |
| s5 | 7b.1 read-only plan; contract saved as docs/7b-run-contract.md | 15m | | done |
| s6 | request contract: runContract.js, the queue and correct tools, undo_of.request_id required, migration draft (_pending_) | 4 turns | | done, not committed; SQL drafted, not queued |
| s7 | run pages: SOQL in full, per-row file, check mode, rehearsal set-up, logic declaration and scope, option B retype, Check results (consume_run_link's p_mode, drafted in the _pending_ request file) | 4 turns | | done, not committed (s7 stopped at the plan guard for switchboard_runs; s7b finished it); SQL drafted, not queued |
| s8 | code review page (helper diff, full commit), /rerun refuses logic, C3 (retired kinds out of every layer), migration draft | 4 turns | | done as run tags s9 and s9b, not committed; SQL drafted, not queued |
| s9 | database step (run tag s10): request and review/C3 migrations, tests 2 and 4; deploy mcp, switchboard-run-pages, switchboard-runner | 3 turns + approvals | db:fn:switchboard_queue_run_request, db:fn:switchboard_correct_run_request, db:fn:switchboard_consume_run_link, db:fn:switchboard_retry_run, db:fn:switchboard_run_preview, db:fn:switchboard_issue_link, db:fn:switchboard_record_code_review, db:fn:switchboard_record_code_diff, db:fn:switchboard_record_run_outcome, db:table:switchboard_code_reviews, db:table:switchboard_run_requests, db:deploy | |
| s10 | reads by link: {label, soql} queries, labels, the sb_setup level removal (tool, ApprovePage, runner, skills), migration draft; built and committed, not deployed | 3 turns | | done as run tags s11 (plan) and s11b (build), not committed; SQL written, not queued |
| s11 | database step (run tag s12): reads migration and test 5; deploy mcp, switchboard-runner; held for the hub | 2 turns + approvals | db:fn:switchboard_sf_read_payload_ok, db:fn:switchboard_actions_guard, db:fn:switchboard_take_sf_result, db:table:switchboard_sf_results, db:table:switchboard_sf_read_log, db:table:switchboard_actions, db:deploy | held until the hub says 7b.2's reads are ready |
| s12 | follow-ups: the hub's answers on names, test runs, review fixes | 1 turn | | |
| s13 | follow-ups: end-to-end with 7b.2 once it lands (pages, reads, review diff) | 1 turn | | |
| s14 | close: skills and docs settled, Finish | 1 turn | | |

## The three fixes

1. **Queue backstop.** switchboard_queue_run_request refuses an undo of a run across several objects (operation
   kind multi, the page's rule at runContract.js:1485), in the page's words, 23514: (a) an undo whose own kind is
   multi; (b) an undo whose undo_of.request_id names a multi data operation. switchboard_correct_run_request needs no
   change: it refuses any change of operation kind. Test: supabase/tests/sb3_runpages-w4p/1_multi_undo_test.sql.
2. **Runner retry.** A refused report's {report_refused} outcome (core.ts recordOutcome, from final()) is tried 3
   times in all, 0.5 s then 1.5 s apart, on a transient error: anything but OUTCOME_FINAL_SQLSTATES and
   OUTCOME_MISSING_CODES. Still failing: the run summary and the reply's outcome_error say "the refused report wasn't
   recorded on the request after 3 tries (<code>): <msg>. The write may have run: check production before running it
   again." deps.wait, setTimeout when not given.
3. **D10.** An expired logic data operation (or its correction) has no "Run the pre-check and rehearsal again"; the
   notice "A logic run's pre-check isn't run again from this page: queue a new pre-check, with its tests and code
   review, from the chat." stands in its place. The expired notice and the Not started line are worded for a logic
   run. Page only: the database's /rerun is not changed (Alex flags that to the hub).

## s1 (sb3_runpages-w4p-s1-k7d2): plan

Lines confirmed at 6e658f4. All files and db items free.

## s2 (sb3_runpages-w4p-s2-q8n4): build

- supabase/migrations/_pending_sb3_runpages-w4p_multi_undo.sql: 267's switchboard_queue_run_request, a diff against
  267 shows only the two refusals; grants restated; a comment sentence added once; smoke check (undone); conformance.
  Every NNN in it and in the test is the number from number-migration at s3.
- supabase/functions/switchboard-runner/core.ts and core.test.mjs: REPORT_REFUSED_WAITS_MS, deps.wait, the retry.
- src/switchboard/runs/RunPage.jsx, RunPage.test.jsx, simulation.js (scenario dataop-logic-expired).
- simulation.test.js: no change needed (the new scenario passes its whole-request test as it stands).
- Cold review: no bugs. Fixed: the logic notice limited to a data operation or its correction (base_page dataop),
  the expired line shortened so it doesn't repeat the notice, a stale comment, the wait dep's comment place, two
  runner tests (a missing 254 not retried; two failures then success).
- For s3, from the review: (1) refusal (b) holds only for an undo that names undo_of.request_id; one naming only a
  run_tag still queues (261's logic refusal has the same gap); (2) check read-only that no undo already queued names
  a multi data operation.

## s3 (sb3_runpages-w4p-s3-v5j1): database step, first half

- gitsync (Alex): main had nothing new, so no drift. No client run or work session is open; the deploy may go in s3b.
- Answers: undos naming only a run_tag stay as they are (Alex flags it to the hub); the database /rerun is unchanged.
- Claimed db:fn:switchboard_queue_run_request and db:deploy. number-migration: 268, file
  supabase/migrations/268_multi_undo.sql (claimed with db:migration:268). Not written yet.
- md5 of the live switchboard_queue_run_request prosrc: 8620d2d5e736e134ec22aaabe1632851, length 60419; 267's body,
  between `as $$` and `$$;`: the same. Match.
- Undo requests in switchboard_run_requests: 12 in all; 0 of kind multi, 0 naming a multi data operation by
  undo_of.request_id, 0 naming only a run_tag. 2 multi data operations exist; nothing to clean up.

## s3b (sb3_runpages-w4p-s3b-m2x7): database step, second half

- Wrote supabase/migrations/268_multi_undo.sql. From the first section on it is the _pending_ file with NNN (and the
  smoke check's nnn) as 268, checked line by line; its function body differs from 267's only by the two refusals (6
  lines). The header now records the s3 md5. Deleted the _pending_ file. The test's three NNN are 268.
- Queued: migration 12a3d665-bc97-4956-ba8e-ed00a4763c3c (first), test --test 66c5c9a3-6319-4775-8915-9fed7cc36bc0
  (after the migration is applied). Queued is not applied.
- Deployed switchboard-runner (963 kB) holding db:deploy, main an ancestor of HEAD. POST /queue without a key:
  401, `{"ok":false,"error":"unauthorized"}`. Runner tests after the deploy: 220 pass.
- The plan guard refused a read-only `git grep` whose pattern held the words "functions deploy" (it read the regex as
  an undeclared deploy target). Not retried; the deploy command went through as declared.
- db:fn:switchboard_queue_run_request, db:deploy and db:migration:268 stay held until the Checkpoint.

## 7b.1: the alfred-v5 side of phase 7b's run contract

The contract is docs/7b-run-contract.md (approved Dec 4, saved verbatim in s5). It is the single source for this thread
and the switchboard 7b.2 thread; nothing in it changes without the hub (switchboard3_design-g2x). Main since 8b6c4d5:
only docs/history/progress-prod_addlink-r8n.md (83ae77d); nothing touching 7b.1's files.

### Field mapping (proposed -> today; K = keep today's name, N = new)

| Contract | Today | Plan |
|---|---|---|
| selected_by.kind soql | kind filter + selected_by.text; SOQL only in details.queries "records"/"sandbox records" (RC 1174-1176, 1436-1457); AND-only grammar filterQueryProblem (RC 1196-1246) | N kind soql with selected_by.where; filter, filterQueryProblem and the records queries removed |
| selected_by.object | operation.object | K operation.object (multi, logic and every page read it); selected_by.object accepted only if equal |
| selected_by.expected_count | counts.expected (total_count, the fingerprint, the typed count) | K counts.expected |
| selected_by.why | selected_by.text | K text |
| selected_by.ids / ids_file | kind ids, text only; no cap in this layer (200 only in retired sf_datawrite) | N ids [..] and ids_file {path, sha256, count} |
| selected_by file for update | FILE_SELECT_KINDS insert, upsert, multi (RC 1179) | K kind file; update added, with values.per_row |
| values.one {fields} | operation.field + operation.value, one each (RC 288, 1316; Q 698-701) | N operation.values.one.fields, null blanks; field and value removed |
| values.per_row {file, columns, sha256} | operation.file + operation.file_sha256 (upsert, insert) | N operation.values.per_row {file, columns, sha256} |
| batch_size | none; class.input ids or search set by LOGIC_IDS_MAX 50,000 (RC 54; Q 226; C ~955) | N batch_size {size 1-200, why}; K class.input (ids = Id file, search = the class's own query), chosen by diagnosis, the 50,000 rule removed |
| check read_back / separate | none; read_back is a step code; logic compares with predicted | N check {mode read_back} or {mode separate, query, reason} (the word also names a page and a check result: different keys, flagged) |
| rehearsal setup, test_records, expect | steps create_test ... delete_test/keep_test; sandbox_text; logic predicted.test_records | N rehearsal {setup, test_records, expect}; K step codes, keep_test_records, predicted (logic values) |
| logic declaration | operation.fields (one object's fields) | N operation.writes [{object, operation insert/update/delete, fields}]; operation.fields removed |
| undo_of.request_id required | optional everywhere (RC 1459-1464; Q 458-460) | required on every undo page, in RC, the tool and Q |
| custom-undo path | nothing in alfred-v5 (UNDO_LEVELS standard, backup_only, none) | nothing to remove here (7b.2); undo pages only for update and insert |
| /rerun refuses logic | page only (D10); consume_run_link rerun branch (263:1040-1056) refuses nothing by kind | refused in consume_run_link |
| option B retype | count must equal total_count (263:929-930); resend only after a run that never started | retry_run takes p_count after a stop before the write; outcome.stopped.fresh {count, inside_tolerance} from 7b.2 |
| logic Check results | separate check page (job_state, compare_records, find_temp_code) | N phase 3 of the logic request: p_mode check_results; remove_temp_code stays as the fallback |
| reads {label, soql} 1-10 | structured single read or queries[] with level, object, count/fields, filters, group_by; no SOQL anywhere | N payload {alias, production, queries [{label, soql}]}; every level key removed |

### Steps, files and database items

- s6: update src/switchboard/runs/runContract.js, runContract.test.js, supabase/functions/_shared/tools/switchboard-runs.ts,
  switchboard-runs.test.mjs, supabase/functions/mcp/index.ts (queue and correct descriptions 3662-3718),
  mcp/index.test.mjs; create supabase/migrations/_pending_sb3_runpages-w4p_7b_request.sql (queue and correct functions),
  supabase/tests/sb3_runpages-w4p/2_request_contract_test.sql. No db items.
- s7: update src/switchboard/runs/RunPage.jsx, RunPage.test.jsx, simulation.js, simulation.test.js, liveSource.js,
  liveSource.test.js, LiveRunRoute.jsx, LiveRunRoute.test.jsx, pageMarks.test.jsx, allows.test.jsx, pretend.test.jsx,
  runEnd.test.jsx, runContract.js and its test (view helpers), supabase/functions/switchboard-run-pages/core.ts,
  core.test.mjs, and the _pending_ request migration and test 2 (Check results is a new p_mode in
  switchboard_consume_run_link, 263's body). No db items.
- s8: update src/switchboard/runs/CodeReviewPage.jsx, CodeReviewPage.test.jsx, codeDiff.js, codeDiff.test.js,
  switchboard-runs.ts and its test (review tool), switchboard-runner core.ts, core.test.mjs, index.ts (code diff route,
  retired kinds), switchboard.ts and its test (retired tools), ApprovePage.jsx and its test (retired renderers),
  salesforce-workflow SKILL.md; create supabase/migrations/_pending_sb3_runpages-w4p_7b_review_c3.sql,
  supabase/tests/sb3_runpages-w4p/4_review_rerun_c3_test.sql. From s7b's review, in the runner: keep
  result.check_results on a Check results run, and refuse an sf_run whose phase it doesn't know.
- s9: number and queue the request and review_c3 migrations and tests 2 and 4; deploy mcp, switchboard-run-pages,
  switchboard-runner. db:fn:switchboard_queue_run_request, switchboard_correct_run_request, switchboard_consume_run_link,
  switchboard_retry_run, switchboard_run_preview, switchboard_issue_link, switchboard_record_code_review (and a new
  switchboard_record_code_diff), db:table:switchboard_code_reviews, switchboard_run_requests, db:deploy. The request
  migration patches live bodies under an md5 guard: if the drift check finds either function changed, re-plan.
- s10: update supabase/functions/_shared/tools/switchboard.ts, switchboard.test.mjs, supabase/functions/mcp/index.ts,
  mcp/index.test.mjs, src/switchboard/ApprovePage.jsx, ApprovePage.test.jsx, ApproveFixture.jsx,
  supabase/functions/switchboard-runner/core.ts, core.test.mjs, index.ts (route comments),
  .claude/skills/salesforce-workflow/SKILL.md, .claude/skills/sf-diagnose/SKILL.md, and the sb_setup level removal;
  create supabase/migrations/_pending_sb3_runpages-w4p_7b_reads.sql, supabase/tests/sb3_runpages-w4p/3_reads_test.sql.
  Built and committed, not deployed.
- s11: number and queue the reads migration and test 3; deploy mcp, switchboard-runner; held for the hub.
  db:fn:switchboard_sf_read_payload_ok, switchboard_take_sf_result, db:table:switchboard_sf_results (drop
  production_full_data), switchboard_sf_read_log (level check), switchboard_actions (the sf_read constraint), db:deploy.
- s12 to s14: follow-ups; progress file and skills; Finish.

claims.cmd check (s5): every file and db item free or already this thread's; no conflicts, nobody waiting.

### Limits added (each refuses only a malformed request, never an approved operation's size or shape)

- selected_by.where: 1 to 90,000 characters, no SELECT, FROM, LIMIT or ORDER BY clause of its own (the code adds them).
- selected_by.ids: each a 15 or 18 character Salesforce Id, no repeats, at most 10,000 inline (more goes in ids_file).
- ids_file and per_row: sha256 64 hex; per_row columns start with Id, 2 to 100 columns, no repeats.
- values.one.fields: 1 to 100 fields, API-name shaped.
- batch_size: a whole number 1 to 200, with why (1 to 300 characters).
- check separate: query starts with SELECT, at most 20,000 characters; reason 1 to 300 characters.
- rehearsal: test_records starts with SELECT; setup at most 10 steps, each {insert: {object, file, sha256}}; expect
  names at least one TEST record.
- operation.writes: 1 to 20 entries, operation insert, update or delete, fields 1 to 100 for insert and update, none
  for delete; no repeated {object, operation}.
- undo_of.request_id required: blocks an undo naming only a run tag.
- /rerun refuses a logic run.
- Reads: 1 to 10 queries; label 1 to 60 characters, unique; soql starts with SELECT, at most 20,000 characters; payload
  at most 100,000 characters.
- Code diff: at most 2 MB, recorded once per review, its commit the review's.

### What stops working in alfred-v5 until 7b.2 lands

Every run page end to end (the helper can't run soql selection, values, check, rehearsal, writes, batch_size, Check
results or option B), every read by link (the helper builds SOQL from the old structured payload today), and the code
review page (no diff until the helper sends one). The simulations, sql, git, sf_check, sb_setup, sf_dataquery, deploys
and tests keep working. No client run happens before 7b.3.

## s6 (sb3_runpages-w4p-s6-h3n9): request contract

- Contract sections 1-5, section 7's request fields (writes, class.input, batch_size) and section 8's undo_of.request_id,
  in the same words in runContract.js, the tool (via runContract.js) with the MCP descriptions, and the SQL. Gone: the
  structured filter, the 50,000 rule, operation.field, operation.value, operation.fields.
- SQL (_pending_ file, not queued): switchboard_where_own_clause and switchboard_run_request_shape_problem (new), then
  queue and correct patched in place: each reads its live body, checks its md5 (queue c7cc2f59..., correct c6f7c9a9...,
  the bodies of 268 and 267, confirmed live), applies replacement pairs that must each match once, and recreates it.
  So the result is 268's body plus only the listed changes; s9 can expand it into full bodies if preferred.
- Test 2: one result row, from a block that undoes itself; accepted, refused, correction and WHERE cases. Run with
  --test in s9, after the migration.
- Not built as written: a logic pre-check selecting by ids still counts with count_filter; a values.per_row change in a
  correction is refused as a new pre-check; a data operation's rehearsal must equal its pre-check's.
- Expected failures until s7: simulation.test.js and RunPage.test.jsx (61 tests), the scenarios' old shapes.
- Cold review fixed: values compared as sent (strip_nulls hid a blanked field), a value edit can't change which fields
  it names, no selection refused in SQL, every undo needs request_id (JS too), a check compares values, 268's two undo
  texts in runContract's words, test_records' 20,000 cap dropped (not in the plan), two description lines corrected.
  Kept as part of the contract's shapes: writes' fields none twice, ids with class.input search refused, values.one
  not with a file, expect's key_field an API name.
- Test 2 has no queue-side case for a dataop whose values differ from its pre-check's by a null only (it needs a passed
  pre-check); check it by hand in s9 if wanted.

## s7 and s7b (sb3_runpages-w4p-s7-p5d2, -s7b-k9w4): run pages, option B, Check results

- Run pages show contract sections 1 to 8: the WHERE in full, ids inline or ids_file (path, count, checksum),
  values.one (null shown as "blank"), values.per_row (file, columns, rows, checksum), the check mode (separate: query
  and reason), the rehearsal (set-up, test_records, expect), a logic run's writes, batch_size scope line and
  class.input, and undo pages naming the request they undo (runContract.js view helpers, RunPage.jsx).
- Option B: a data operation that stopped before its write shows outcome.stopped.fresh; Alex types that count and
  the page posts resend with count (liveSource retryCount, core.ts), switchboard_retry_run(p_count).
- Check results: on a logic dataop whose run ended with its job, the page offers Check results (core.ts route
  check-results, consume p_mode check_results) and shows that run and what it found (preview check_results). The
  removal page stays as the fallback. The stopped logic scenario now offers Check results too.
- SQL (_pending_ file, not queued), rewritten as full bodies as Alex decided in s6: the md5 guard covers all five
  replaced functions (queue 268, correct 267, consume and retry 263, preview 260); helpers as s6; consume with
  check_results; retry dropped and created with p_count (callers: switchboard-run-pages only); preview with
  check_results; comments; a smoke check that undoes itself; conformance. queue and correct are s6's patched bodies,
  checked equal line for line.
- Test 2: new sections k (consume check_results: refused before the job, queues with phase, preview, one at a time,
  none after a pass, retry never takes it) and f (retry count: not after records changed, wrong count, no count as
  before, the fresh count resends with payload.count, once per stop, check_results only on logic). Run with --test in s9.
- Scenarios moved to the new shapes; new: precheck-soql, precheck-ids-file, precheck-rehearsal-setup, dataop-per-row,
  dataop-check-separate, dataop-stopped-fresh, dataop-stopped-fresh-outside, pretend-precheck-logic-writes,
  pretend-logic-check-results, pretend-logic-check-results-done.
- Not built as written, or left for 7b.2 and the hub:
  - s6's three limits stand: a logic pre-check selecting by ids still counts with count_filter; a values.per_row
    change in a correction needs a new pre-check; a data operation's rehearsal must equal its pre-check's.
  - Check results' findings travel in that run's result.check_results (shape proposed to the hub: job {status,
    batches_done, batches, errors}, read_back {checked, matched}, removed [names], id_file); the runner files the run
    as "other" and records no outcome, because the request's outcome belongs to the write's run.
  - The logic data operation's own steps still list read_back, remove_class and delete_id_file; moving them to Check
    results is 7b.2's (the helper) or the module's to decide.
  - The helper must act on payload.phase check_results and payload.count (7b.2); until then neither runs end to end.
- Cold review (s7b) fixed: a resend at a typed count now passes consume's write gates again (checks in use, code and
  class commits reviewed); the count is taken only with changed 0 and fresh.inside_tolerance given; test k's job is
  record_run_outcome's shape; k6 now has a stuck Check results action newest, so it can fail; f3b and f3c added;
  the count is capped at 999,999,999 in core.ts; a header comment corrected.
- Carried to s8 (runner, in s8's scope): keep result.check_results on a Check results run (the runner's result
  whitelist drops it today, so found never reaches the page), and refuse at pickup an sf_run whose phase the runner
  doesn't know, so a helper older than 7b.2 can't run the logic write again as "Check results".
- For the hub: where the batch job's Id lives (record_run_outcome's job is {batches_done, batches, errors}); whether
  a passed Check results should mark the class and Id file gone on the request, so the page stops saying "left" and
  no removal page is queued; and how option B's resend passes "records match the backup" when the count moved.
- s9: deploy switchboard-run-pages only after the request migration is applied (resend always sends p_count).

## s8: the three logic phases, option B, Check results marks gone, Alex's fixes

New step order (Alex, s8):
- s8: this step.
- s9: the review page (section 11), /rerun refusing a logic run, C3, and the runner (refuse an unknown phase, pass
  result.check_results and result.deploy_count through, write outcome.job; switchboard_record_run_outcome accepting
  job {id, started_at}; the mcp index.ts logic step description).
- s10: the database step for the request and review/C3 migrations; deploy mcp, run-pages and switchboard-runner.
- s11: reads by link and the sb_setup level removal; built and committed, not deployed.
- s12: the reads migration and deploy, held for the hub.
- s13 and s14: follow-ups.

Done:
- Phases (contract 7): a logic data operation's page offers Deploy and count first (route deploy-count, consume
  p_mode deploy_count, an sf_run with phase deploy_count, the link left unused, one at a time), shows its code checks
  (the commit on GitHub, the class, its -meta.xml) PASS/FAIL and the count, then Start (Approve, the typed count must
  equal the request's), then Check results (needs outcome.job.id). consume refuses Start until the link's newest
  Deploy and count passed (a plain simulation excepted). The preview carries deploy_count; run never is one.
- Steps by phase: deploy (still_match_backup, login_can_write, automation_unchanged, validate_class, deploy_class,
  confirm_reviewed_code, count_ids or count_search), start (type_count, upload_ids for ids, write), check (read_back,
  remove_class, delete_id_file for ids, save_results). count_ids is new. A proposal to 7b.2.
- Option B: after a resend at a count the page says the backup was retaken; the undo names the latest backup.
- Check results marks gone per item (switchboard_check_results_gone, runContract checkResultsGone): the class only
  with its test class, the Id file only when deleted; a job with an id now counts as the class left until then.
- Fixes a to e: each write described by its own object and operation; reads and writes name every object (and the
  set-up's inserts in the sandbox); a set-up's rehearsal steps name its inserts and end with the TEST-records delete;
  an ids logic pre-check has no check_search_count; no sf commands on the pages.
- Scenarios: pretend-logic-deploy-waiting, -deploy-passed, -code-check-failed, -count-moved, -started,
  -check-results-partial, dataop-resent-new-count; changed: pretend-precheck-logic(-writes), pretend-dataop-logic-ids,
  pretend-logic-check-results(-done).
- Test 2: k1b (a job with no id), d1 to d8 (Deploy and count), g1 to g3 (gone), comments and grants. Not run (s10).
- Limits: the runner still drops result.deploy_count and result.check_results and writes no outcome.job, and
  record_run_outcome takes the old job shape (s9). switchboard-runs.test.mjs fails 2 tests on its old logic step
  order: outside s8's scope, fixed in s9.
- Cold review (s8) fixed: Start needs every code check passed and the count found equal to the request's, in consume
  (test d5c) and on the page; a plain simulation goes straight to Start; the backup line says "retakes" until the
  resent run passes; after a passed Check results the class-left line points at the removal run; a Check results that
  finished with no pass is offered again; three comments corrected.
- For the hub (review finding 1): Deploy and count deploys the class but records no outcome, so if Start never
  follows (a moved count, a failed check, Alex walks away) the class is in production with no removal page possible.
  Either the runner records class_kept as the outcome for a Deploy and count that deployed, or the still-left rule
  counts such a run. Not built.
- Review notes kept: fixes b and c live in the simulation manifest; the live manifest is the module's, so they reach
  live pages only when the module matches. Gone names compare case-sensitively (fails safe: left).

## s8b: Alex's test of s8, and hub m4

- Item 1: pretend-logic-started's Start run never ended and had no outcome, so no job line and no Check results. Now
  Start ends with outcome.job {id, started_at} (the batch job runs on in Salesforce): "Batch job <id>, started
  <time>" and Check results offered.
- Item 2: "What the run did" takes the Check results run: "Id file: deleted, by Check results" once a passed one
  deleted it, and a new class line (still in production, or removed with its test class, by Check results); the
  request's "Temporary code in production" line too.
- Item 3: "After you approve" on a logic data operation names the three requests; the count is typed at Start.
- Item 4: each code check worded by its result (matches / doesn't match; on GitHub / not on GitHub).
- Hub m4: switchboard_deploy_count_deployed(uuid): a Deploy and count run reported deploy_count.deployed true and no
  outcome is recorded. The queue takes a removal page then with no outcome, and the class-left rule in queue, consume
  and retry counts it. The page says the class is in production (run-class-deployed) until an outcome is recorded.
  Any such run counts, not only the newest (a later one that stopped before deploying leaves the class there).
  deploy_count.deployed is a shape proposal to 7b.2. New scenario pretend-remove-temp-code-after-deploy; test 2
  section m.
- Cold review (s8b) fixed: once a removal page removed the class, consume refuses Deploy and count and Start on that
  logic request (a redeploy would read as removed, and Start would run without its class; test m6); the deployed
  line says "until removed" (the page can't see removal pages) and follows logicPhase (Start offered or not);
  comments corrected.
- For 7b.2: every Start that stops with the class deployed must record class_kept; once any outcome is recorded the
  deploy rule no longer counts.

## s9 and s9b (sb3_runpages-w4p-s9-n6h1, -s9b-q4r8): code review page, /rerun, C3, the runner's phases

- Code review (section 11): new _pending_ review_c3 file (commit_full, base_commit, diff, diff_sha256, diff_at on
  switchboard_code_reviews; reviewed needs the diff; record_code_review takes commit_full and notes {path, line}, no
  file text; new switchboard_record_code_diff, service_role only). Runner: code_diff items in /pending and POST
  /code-diff. The preview (request file) returns commit_full, base_commit, diff, diff_at. The page parses the helper's
  patches, shows the full commit and "Waiting for the desktop helper's diff" with Reviewed off.
- /rerun refuses a logic run (consume, request file; test 2 r1). C3: issue_link refuses sf_dataop, sf_datawrite and
  sf_read_prod_data; their tools, renderers and runner kinds are gone; sf_dataquery stays.
- Runner: deploy_count and check_results pass through on their own phase; Start's write.job {id, started_at} reaches
  record_run_outcome; a phase the helper doesn't list is refused at pickup. Skill version 2026-12-04a.
- Slips a, b, c: idFileLeftLine; the removal page's reads/writes and type_count (simulation manifest; the live words
  come from the module's manifest, 7b.2).
- Cold review fixed: queue, correct, consume and retry take a logic run's review only with commit_full and the diff
  (pre-s9 reviews must be recorded again), and the code_review evidence carries commit_full; a note off a changed line
  is shown apart, not refusing the page; a diff with no files is refused; started_at must be a real date; the MCP
  text gives the phase order and says still_left can be stale after Check results; sf_read_prod_data in
  RETIRED_LINK_KINDS.
- Not fixed (out of scope or later): switchboard-run-pages' /review doesn't refuse Reviewed without a diff itself
  (the constraint does, as a generic error); retired sf_dataop/sf_datawrite actions left consumed are never timed out
  (a one-off repair if any exist); the /pending code_diff item's repo can be null (review.repo isn't required);
  still_left isn't recomputed after Check results; test 4's c1/c2 read function bodies rather than issuing links.

## s10 (sb3_runpages-w4p-s10-j8m5): database step, first half

- s9b tested and accepted by Alex (all six scenarios).
- Drift check: HEAD, main and origin/main are all 83ae77d; the last sync (Dec 4 06:44) brought only
  docs/history/progress-prod_addlink-r8n.md. Nothing touches a function or table either file changes; main's newest
  migration is 268.
- Claimed: db:fn (13: where_own_clause, run_request_shape_problem, check_results_gone, deploy_count_deployed,
  queue_run_request, correct_run_request, consume_run_link, retry_run, run_preview, issue_link, record_code_review,
  record_code_diff, record_run_outcome), db:table (code_reviews, run_requests, run_links, actions, runs), db:deploy.
- Numbered: 269 = supabase/migrations/269_7b_review_c3.sql, 270 = supabase/migrations/270_7b_request.sql (claimed
  db:migration:269, 270). Not written yet.
- md5, live against each guard: all eight match (issue_link 227, record_code_review 250, record_run_outcome 264,
  queue_run_request 268, correct_run_request 267, consume_run_link 263, retry_run 263, run_preview 260). The five new
  functions and the five new code_reviews columns don't exist yet.
- Carry to s13: the removal page's count step says "less any find_kept_class found already gone" (an internal step
  name), and its first steps read "Find kept class." and "Validate removal."; both need plain words.

## s10b (sb3_runpages-w4p-s10b-f3k7): database step, second half

- Written: 269_7b_review_c3.sql and 270_7b_request.sql from the _pending_ files. diff against each shows only the
  self-references (269: lines 1, 6-7, 25; 270: line 1). Both end with their self-undoing smoke check, then
  `select public.platform_check_conformance()`. Both _pending_ files deleted.
- Tests 2 and 4: line 1 names 270 and 269.
- Queued, in run order (queued, not applied):
  1. 03a39a0d-6f1e-4c20-a0b6-9e6e1112860c: migration 269 (code_reviews' diff columns, record_code_diff, three replaced).
  2. db603b66-af6a-4579-b914-880e471377ec: migration 270 (four helpers, five request functions replaced).
  3. 24d7da84-7ec5-44ff-ad0c-9e5fbb2edd8e: test 4, --test.
  4. e61487ba-2ae2-40f7-9891-cc98cea457a2: test 2, --test.
- All db: claims and db:deploy still held, for s10c.

## s10c (sb3_runpages-w4p-s10c-v6t1): test fixes

- Alex approved 269 and 270: both applied, smoke checks passed, CONFORMANT. Both tests failed on defects in the tests.
- Test 4, c2_dataquery_stays: it searched issue_link's body for "sf_dataquery", which 269's own comment names. It now
  checks behaviour: a minimal valid sf_dataquery (242's payload check) in project w4p-s9-c2 is not refused as retired.
- Test 2: m6's setup wrote the removal page's outcome alone, against 254's outcome_whole. It now gives that page its
  own link, finished action and run, and sets outcome, outcome_run_id and outcome_recorded_at together. No check's
  expectation changed.
- Queued (--test): test 4 2c86dd69-b471-460d-9a77-2f8e50670d06, then test 2 43411b34-abb4-4fdf-85c5-e9d3ac1a2249.
- All db: claims and db:deploy still held. The deploy is s10d.

## s10d (sb3_runpages-w4p-s10d-q3h8): deploy, and c2's payload

- Test 2 passed 89 of 89. Test 4 passed 31 of 32: c2's sample sf_dataquery lacked payload.org_type, which the guard requires on insert.
- Alex confirmed at 16:49 that no client run or work session was open. main is in HEAD.
- Deployed, in order: mcp, switchboard-run-pages and switchboard-runner, each "Deployed Functions.".
- POST /queue on switchboard-runner with no key answers 401.
- Function tests: 429 of 429 pass (switchboard-runs 30, switchboard 109, mcp index 55, run-pages core 22, runner core 213).
- c2: org_type "production" added. Every live insert-time check was read (the constraints, the guard's sf_dataquery
  lines, and switchboard_dataquery_payload_ok as 244 left it), and the sample meets each one. What c2 checks is unchanged.
- Queued test 4 (--test): 1e80abd7-5849-405e-aee7-a3cb3c1ee52e.
- All db: claims and db:deploy still held. The Checkpoint is next.

## s11 (sb3_runpages-w4p-s11-r7m2): plan for reads by link (contract section 9)

The Checkpoint (b532464) released every db: claim and db:deploy; this thread holds 45 file claims and no db: item.
Deploy hold (section 12): s11b builds, and the work is committed in the worktree. The migration is not applied and
nothing is deployed until the hub says 7b.2's helper side of reads is ready (s12).

### Where the read shape and the levels live today

- MCP tool, supabase/functions/_shared/tools/switchboard.ts:
  - sfReadPayload, sfReadQueries and sfReadLevel: the level grammar, structured filters and group_by, and the 32,000
    cap.
  - sfReadHeadline: "PRODUCTION FULL DATA:".
  - queue_switchboard_sf_read: kill switch and budget, kept.
  - get_switchboard_sf_result: stamp and production_full_data.
  - sbSetupPayload: SB_ORG_KEYS and SB_ORG_NEEDS level, the objects-or-metadata rule, and TERMINAL_ONLY's
    contract-flag and ids/data names.
- MCP descriptions and zod schemas, supabase/functions/mcp/index.ts (about lines 3775 to 3900): queue_switchboard_sf_read
  (level, filters, group_by, PRODUCTION FULL DATA, "never SOQL"), get_switchboard_sf_result, and
  queue_switchboard_sb_setup's org level.
- Runner, supabase/functions/switchboard-runner/core.ts:
  - sfResult (single read) and the queries path (O46): LEVELS, the level and object log columns, and
    production_full_data stamping.
  - index.ts: the /sf-result comments.
  - The sf_read kind and the result fetch stay.
- Approve page, src/switchboard/ApprovePage.jsx: sfReadLines, SfReadQueries, filterWords, groupWords,
  isProductionFullData and its banner, the "access level against orgs.json" line, and the sb setup org line's
  "level ...". The banner's style is in src/switchboard/runs/look.js. ApproveFixture.jsx has no read sample today.
- Database:
  - switchboard_sf_read_payload_ok (265) behind the constraint switchboard_actions_sf_read_payload.
  - The constraint switchboard_actions_sb_setup_payload: every org needs level objects or metadata.
  - switchboard_sf_results.production_full_data (233).
  - switchboard_take_sf_result (265) returns it.
  - switchboard_sf_read_log.level, with the check switchboard_sf_read_log_level, plus object, fields, filters,
    objects and group_by.
  - The guard (248) has no sf_read rule.
  - switchboard_settings.sf_reads_enabled is the kill switch, kept.
  - No level column or setting exists anywhere else.
- Skills:
  - salesforce-workflow, the reads section (about lines 655 to 700): levels, orgs.json, structured queries, the banner.
  - sf-diagnose: lines 39, 70-71, 118, 168 and 176-177 (read levels, the banner, "lowest level first").
  - cli-workflow: only names get_switchboard_sf_result; unchanged.
- sf_dataquery: untouched.

### Files (s11b)

- create:
  - src/switchboard/readLabel.js and readLabel.test.js: the "Counts only" or "Returns record values: <fields>" label
    from a SELECT list.
  - supabase/migrations/_pending_sb3_runpages-w4p_reads.sql
  - supabase/tests/sb3_runpages-w4p/5_reads_test.sql
- update:
  - supabase/functions/_shared/tools/switchboard.ts and switchboard.test.mjs
  - supabase/functions/mcp/index.ts and index.test.mjs
  - supabase/functions/switchboard-runner/core.ts, core.test.mjs and index.ts
  - src/switchboard/ApprovePage.jsx and ApprovePage.test.jsx
  - src/switchboard/ApproveFixture.jsx and ApproveFixture.test.jsx (read samples: counts only, record values, a long
    query)
  - src/switchboard/runs/look.js (drop the banner style if nothing else uses it)
  - .claude/skills/salesforce-workflow/SKILL.md
  - .claude/skills/sf-diagnose/SKILL.md (not claimed yet; free)
  - docs/progress-sb3_runpages-w4p.md
- delete: nothing.

### Database (the migration, numbered at s12's database step, after gitsync; probably 271)

1. switchboard_sf_read_payload_ok(jsonb): the new shape is {alias, production, queries: [{label, soql}]}:
   - alias as today; production a boolean;
   - queries 1 to 10, each exactly {label, soql};
   - label 1 to 60 characters, no control character, unique in the read;
   - soql a string of 1 to 20,000 characters starting with SELECT (after blank space, any case);
   - the payload at most 100,000 characters.
   It still accepts 265's shapes for rows already stored (see Q1).
2. switchboard_actions_guard (from 248): on insert, an sf_read must be the new shape, and an sb_setup org must not
   carry level (Q1).
3. switchboard_actions_sb_setup_payload: drop and add it again, with level optional (objects or metadata, so old
   rows pass on their status updates); the guard refuses it on new rows.
4. switchboard_take_sf_result: replaced (same signature and grants).
   - It always returns {action_id, results: [{index, label, ok, count, rows, truncated, reason?}]}.
   - It no longer returns production_full_data.
   - Take-once, the 10-minute expiry and "null until every query has stored its row" are unchanged.
5. switchboard_sf_results: drop production_full_data (after 4; the rows live 10 minutes, so no history is lost).
6. switchboard_sf_read_log: add label (text, 1 to 60, nullable). query_text carries the approved SOQL. level, object,
   fields, filters, objects and group_by are kept for old rows and no longer written (Q2).
7. The comments on switchboard_actions.payload, the constraints and the columns; a smoke check that undoes itself;
   conformance. No new table, view or function, so no new grant.
- db: items to claim at s12: db:fn:switchboard_sf_read_payload_ok, db:fn:switchboard_actions_guard,
  db:fn:switchboard_take_sf_result, db:table:switchboard_actions, db:table:switchboard_sf_results,
  db:table:switchboard_sf_read_log, db:deploy, and the migration number from number-migration. All checked free
  today.

### Limits

- Added, each refusing only a malformed read:
  - queries must be exactly {label, soql};
  - soql must be a string starting with SELECT, at most 20,000 characters;
  - the payload at most 100,000 characters (up from 32,000);
  - the sb_setup guard refuses level on a new org.
- Kept:
  - alias format; production a boolean;
  - 1 to 10 queries; unique labels of at most 60 characters;
  - the kill switch (sf_reads_enabled);
  - the budget (20 reads per 10 minutes, 200 a day, one read = one count);
  - results expire after 10 minutes and come back once;
  - the 1,000-row cap per query, which truncates and flags; it never refuses (Q3).
- Removed:
  - the level enum and the per-level rules: objects lists, metadata describes, ids returns only Id/CreatedDate/
    LastModifiedDate, data;
  - "never SOQL text";
  - the structured fields, filters, count, limit and group_by grammar: the depth of 2, the 20 conditions, the
    100-item in list, like's starts/contains/ends, group_by's 1 or 2 entries and its month-only rule at ids;
  - the single-read shape;
  - the 32,000 cap;
  - PRODUCTION FULL DATA (headline, banner, result stamp, column);
  - sb_setup's required level (objects or metadata), and the "ids and data stay in the terminal" refusal;
  - TERMINAL_ONLY's contract-flag names, now just unknown keys.

### The label (page only, readLabel.js)

- It parses the top-level SELECT list: commas outside brackets and quotes, up to the first top-level FROM.
- "Counts only" when every item is COUNT(), an aggregate (COUNT, COUNT_DISTINCT, SUM, AVG, MIN, MAX, with or without
  an alias), Id, CreatedDate or LastModifiedDate.
- Otherwise "Returns record values: " and the other items as written.
- A subquery, TYPEOF or FIELDS(...) is a record value.
- Never a refusal: if the list can't be parsed, "Returns record values: (could not read the field list)".

### Tests

- Unit:
  - switchboard.test.mjs: the new payload rules and every refusal sentence, the old shapes refused, the headline,
    sf_result's shape with no stamp, sb setup without level and refusing level.
  - index.test.mjs: the schemas and descriptions.
  - core.test.mjs: /sf-result per query, the log row's label and query_text, no production_full_data, and the kill
    switch.
  - ApprovePage.test.jsx: each query shown in full with its label; no banner; the sb setup line without level.
  - readLabel.test.js: counts, aggregates with aliases, GROUP BY fields, relationship fields, subqueries, FIELDS(ALL),
    a FROM inside a string.
  - ApproveFixture.test.jsx.
- SQL: 5_reads_test.sql (--test at s12). It checks:
  - the new shape accepted, each malformed one refused;
  - an old shape refused on insert but an old row's status update still passing;
  - sb_setup with level refused on insert;
  - take_sf_result's shape with production_full_data gone; the label column; conformance.

### Questions for Alex (s11)

- Q1. Old rows: Postgres checks a CHECK constraint on every update of a row, so an sf_read or sb_setup row stored
  in the old shape would fail its next status change (expiry, consume) if the constraint accepted only the new
  shape. Plan: the constraints keep accepting the old shapes, and the guard refuses them on insert (as 244 did for
  org_type). OK?
- Q2. The read log keeps its old columns (level, object, fields, filters, objects, group_by) for history and stops
  writing them, and gains label. Or should they be dropped?
- Q3. The kill switch, the budget and the 1,000-row cap per query stay. Section 9 doesn't remove them, and the
  "Kept" list doesn't name them either. I see no conflict. Confirm?
- Q4. Section 9 has no describe or object list: the metadata and objects levels go. Diagnosis can still query
  EntityDefinition and FieldDefinition with SOQL, and sf_check's metadata check stays. Is losing the describe
  read intended?
- Q5. The label rule taken literally makes a GROUP BY field in the SELECT list ("SELECT Status__c, COUNT(Id) ...
  GROUP BY Status__c") "Returns record values: Status__c", and makes SUM(Amount) "Counts only". OK?
- Q6. The label lives on the page only. The tool's headline becomes "SF READ ON <alias> (PRODUCTION|SANDBOX):
  N QUERIES, READ ONLY". OK, or should the tool's reply carry each label too?
- Q7. "Each query a SELECT" is checked only as text that starts with SELECT. A semicolon or bad syntax is left to
  Salesforce, which reports per query (ok false with its reason). OK?
- Q8. The sb_setup link sends no vault or domain settings today (no such keys in SB_KEYS or the constraint), so
  that part of section 9 needs no change here. Confirm.

Alex's answers: Q1 yes; Q2 keep the old columns, add label; Q3 confirmed; Q4 yes (a read is SELECT queries only;
flagged to the hub); Q5 follow the contract's IWH verification example: a field also in the GROUP BY is Counts only,
and so are aggregates, Id, CreatedDate and LastModifiedDate (flagged to the hub); Q6 yes, headline "SF READ ON
<alias> (PRODUCTION|SANDBOX): N QUERIES"; Q7 yes; Q8 confirmed, with a test that proves it.

## s11b (sb3_runpages-w4p-s11b-k5w9): reads build, done, not committed, not deployed

- The tool (switchboard.ts): sf_read takes {alias, production, queries: [{label, soql}]} only; sb_setup refuses an
  org's level, and every vault, domain and production key (a test proves the link sends none).
- mcp/index.ts: the read, result and sb_setup descriptions and schemas match.
- The runner (core.ts, index.ts comments): /sf-result has one path. Each query gets one result row and one log row
  with its label and the approved SELECT. No level and no production_full_data. A read in an old shape is refused
  (409, "queue it again").
- readLabel.js: Counts only, or Returns record values: <fields> (Q5, with the IWH example named as the reason).
- ApprovePage: each query is numbered with its label, its tag and its SELECT in full (monospace). The org banner is
  kept. There is no PRODUCTION FULL DATA banner and no level on the sb_setup org line. A read in an old shape says
  to queue it again.
- ApproveFixture has an sf_read fixture. look.js loses RED_BANNER.
- The salesforce-workflow and sf-diagnose skills are rewritten for SELECT reads.
- The migration, _pending_sb3_runpages-w4p_reads.sql:
  - an md5 guard on the three live bodies (265's payload check and take, 248's guard);
  - the payload check (new shape, plus 265's shapes for old rows);
  - the guard (old read shapes and an sb_setup level refused on insert);
  - the sb_setup check with level optional;
  - take without production_full_data;
  - the column dropped and the log's label added;
  - a smoke check that undoes itself, then conformance.
- Test 5 (supabase/tests/sb3_runpages-w4p/5_reads_test.sql): written, not queued.
- Measured live on 2026-12-04, read-only:
  - two sf_read rows in the old shape are still link_issued;
  - six sb_setup rows carry a level.
  Both stay valid under the new checks.
- Tests:
  - functions: 421 of 421 (switchboard-runs 30, switchboard 104, mcp 55, run-pages core 22, runner core 210);
  - app: 4,323 passed, 7 skipped;
  - scripts: 77 of 77;
  - `CI=true npm run build` passed.

## s13 (sb3_runpages-w4p-s13-t4n6): plan for five small fixes, after the hub's m12 (contract revision 5)

Plan only. Live md5s (prosrc, CRLF to LF), read on 2026-12-05:
- switchboard_record_run_outcome(uuid,jsonb) 04c20e7695ce2d2a4f3cc4051a609189 (269)
- switchboard_record_code_review(uuid,jsonb) f32ab8c93b1630bd42dbd8344f26c72b (269)
- switchboard_check_results_gone(uuid,text) 34e7d70142cec3139cf13f7de813df2d (270, called, not replaced)
- switchboard_record_code_diff(uuid,jsonb) 4d7fb569bebba98a25436e07053c8c52 (not changed)
- the three the held reads migration guards are unchanged since s11b (e4dd3f25..., 759e55a3..., 7d14ad46...).

**Ships now: items 1, 3, 4 and 5.** Item 2 rides with the held reads deploy.

### 1. The removal page in plain words (ships now; front end only, no migration, no function deploy)

- Where: the words Alex saw come from `src/switchboard/runs/simulation.js` only.
  - "Find kept class." and "Validate removal." are the `codeWords` fallback, because SIM_TEXTS has no entry for
    find_kept_class or validate_removal.
  - Line 61: the type_count text "... less any find_kept_class found already gone ...".
  - Line 981: a run summary starting "find_kept_class found nothing left ...".
- A real run page takes its step words from the module's manifest (RunPage.jsx line 565; the code shows in
  monospace only when the manifest has no text). Those words are built in the switchboard repo (Q3).
- Change:
  - add SIM_TEXTS for find_kept_class: "Check production for the temporary class, its test class and the Id file
    this run removes, and list any that are already gone." The Id-file-only page says "the Id file".
  - add SIM_TEXTS for validate_removal: "Check that removing the class and its test class would succeed in
    production, running the named tests. Nothing is removed yet."
  - type_count: "You type how many of them are still there, at most N (...). The first step lists any already
    gone; anything else stops with nothing changed."
  - the summary: "Nothing was left in production: the class, its test class and the Id file were already gone."
  - The three comments that name the code stay (they are for developers).
- Files: simulation.js, simulation.test.js, RunPage.test.jsx (line 399 pins the old sentence).
- Limits: none added or removed.

### 2. Revision 5's label rule (HELD with the reads deploy; front end only)

- Where: `src/switchboard/readLabel.js` (s11b, in ec7139f).
- Change:
  - drop the GROUP BY exception (the `groups` set and its parsing). A grouped field now returns its values.
  - the aggregates are COUNT(), SUM, AVG, MIN and MAX. COUNT_DISTINCT stays only if Alex says so (Q1).
  - Id, CreatedDate and LastModifiedDate stay counts-only.
  - the comment cites revision 5 section 9 and the IWH example, now "Returns record values: actblue__APIID__c".
- Files:
  - readLabel.test.js: IWH expects record values; the other GROUP BY cases flip.
  - ApproveFixture.jsx and ApproveFixture.test.jsx: "Duplicate API ids" and "Plans by month" become record values.
  - ApprovePage.test.jsx: queries 2 and 3 of READ_PROD become record values.
  - .claude/skills/salesforce-workflow/SKILL.md: drop "and fields that are also in its GROUP BY".
  - sf-diagnose SKILL.md: no change ("a COUNT() or a GROUP BY count" stays good advice; the page tags it).
  - mcp/index.ts: checked, states no GROUP BY rule; no change.
- The held migration is untouched: the label is page-only and never refuses.
- Limits: none. The label is never a refusal (revision 5).
- **Keeping it held (Q2).** readLabel and the approve page are front end, which deploys on any push to main, and
  the s11b page is already in ec7139f on this branch. A Checkpoint names only the migration and function paths,
  so it carries neither. Item 1's front end, though, ships only when main gets this branch's front end, and that
  brings the reads page with it.

### 3. still_left recomputed after Check results (ships now; migration, runner and mcp deploys)

- Where: `switchboard_record_run_outcome` (269) writes still_left {class, id_file} from three reads. Its
  264 carry-forward reads the same. None calls `switchboard_check_results_gone`, which the queue, consume and retry
  functions (270) do. A Check results run (sf_run, phase check_results) records no outcome, because outcomeOf
  covers only write and check. So the stored still_left goes stale once Check results passes.
- Live: six logic dataop requests carry still_left, all {class:false, id_file:false}. None is stale, so no backfill
  is needed (Q4).
- Change:
  - the migration replaces record_run_outcome (md5 guard 04c20e76...). Its still_left reads and the carry-forward
    add `and not public.switchboard_check_results_gone(d.id, 'class')` and the same for 'id_file';
  - a new `switchboard_refresh_still_left(p_run_id uuid)`, security definer, granted to service_role only, nothing
    to anon or authenticated. For a finished, passed check_results run, it recomputes the logic request's
    outcome.still_left the same way and returns it. Otherwise it returns null and changes nothing;
  - runner core.ts /result: after finishRun, for a check_results phase it calls the deps hook. A refusal or
    missing function is noted in the reply; a transient error is retried, as recordOutcome is. index.ts gets the
    hook;
  - mcp/index.ts: the "still_left can be stale after Check results" text goes; mcp/index.test.mjs lines ~376-384
    follow.
- Limits: none added or removed. still_left only gets more accurate.
- Tests: runner core.test.mjs (passed run refreshes; failed run doesn't; a missing function is noted), mcp
  index.test.mjs, and the new SQL test 6 (below).

### 4. A clear message when Reviewed comes before the diff (ships now; switchboard-run-pages deploy)

- Where: CodeReviewPage.jsx already greys Reviewed until the diff arrives (`WAITING_DIFF`). The server's /review
  (switchboard-run-pages core.ts handleReview) doesn't check, so a stale page reaches 269's constraint
  `switchboard_code_reviews_reviewed_has_diff` and gets the generic error.
- Change:
  - handleReview, when answer is reviewed, commit_full is set and diff is null: 409 "The desktop helper's diff
    hasn't reached Alfred yet. Wait for it to appear on this page, then click Reviewed again. Nothing was
    recorded.";
  - index.ts answerReview maps the constraint's 23514 to the same words, as a backstop for a diff race.
- No migration. The constraint stays.
- Limits: none new; the refusal already exists, with clearer words.
- Tests: switchboard-run-pages core.test.mjs (both paths); CodeReviewPage.test.jsx shows the server's words.

### 5. code_diff's repo required (ships now; migration, mcp and runner deploys)

- Where:
  - runner index.ts lines 189-194: codeDiffsPending maps a missing repo to null;
  - core.ts lines 149 and 709 type it `string | null`;
  - `switchboard_record_code_review` (269) doesn't require it;
  - codeReviewProblems (runContract.js line 2052, used by the MCP tool) doesn't check it.
- Live:
  - one open review has no commit_full and a repo;
  - three reviewed rows have no diff: two with a repo, one with null;
  - no review with a full commit lacks a repo.
- Change:
  - codeReviewProblems: "Add repo: the client repo's absolute folder, as `sb project add` registered it" when
    repo isn't a string of 1 to 240 characters (codeDiffProblem's rule);
  - the migration replaces record_code_review (md5 guard f32ab8c9...) to refuse the same;
  - runner index.ts: codeDiffsPending leaves out a review with no repo, which affects only old rows (Q5);
  - core.ts types become `repo: string`;
  - the simulation's review scenarios get a repo if any lacks one.
- **Limit added: repo required, 1 to 240 characters, on record_switchboard_code_review.** It blocks a code review
  recorded with no repo, or one longer than 240 characters. No live open review is affected.
- Tests: runContract.test.js, simulation.test.js (review scenarios), switchboard-runs.test.mjs, runner
  core.test.mjs, mcp index.test.mjs if the description changes, and SQL test 6.

### The migration and test (ship now, separate from the reads)

- `supabase/migrations/_pending_sb3_runpages-w4p_still_left_repo.sql`, numbered at s13b's database step:
  - md5 guards on record_run_outcome and record_code_review;
  - the two replacements and the new refresh function, granted explicitly, nothing to anon;
  - a smoke check that undoes itself;
  - `select public.platform_check_conformance()`.
- `supabase/tests/sb3_runpages-w4p/6_still_left_repo_test.sql`: undoes itself and returns a results row. It checks:
  - still_left false after a passed Check results run;
  - unchanged after a failed one;
  - a review with no repo refused.
- The reads migration stays _pending_ and keeps its own number for s12. If both are numbered, this one is numbered
  first because it ships first.
- Database items at s13b's database step:
  - db:fn:switchboard_record_run_outcome, db:fn:switchboard_record_code_review,
    db:fn:switchboard_refresh_still_left;
  - db:table:switchboard_run_requests, db:table:switchboard_code_reviews;
  - db:deploy.
- Deploys in order: the migration, then switchboard-runner, mcp and switchboard-run-pages.

### Left alone

The stale consumed sf_dataop and sf_datawrite actions (retired kinds).

### Questions for Alex (s13)

- Q1. Revision 5 names COUNT(), SUM, AVG, MIN and MAX. Is COUNT_DISTINCT also counts-only, or does it return
  record values? I'd keep it counts-only, since it returns a number.
- Q2. Items 1 and 2 are both front end, and the reads page is already in ec7139f. Pushing item 1 to main means a
  Finish, which also deploys the reads page before 7b.2 is ready. Options:
  (a) item 1 waits for the reads Finish (my suggestion: the simulation words are only Alex's test page);
  (b) Finish now, and the approve page shows every read link as "queue it again" until s12 ships.
  Items 3, 4 and 5 ship by Checkpoint either way: their changes are the migration and function paths.
- Q3. The real run page's step words come from the switchboard module's manifest. Does the hub ask the switchboard
  thread to use the same plain words for find_kept_class and validate_removal?
- Q4. No backfill of still_left, since none is stale today. Agreed?
- Q5. The one old reviewed row with no repo is left out of code_diff, not filled. Agreed?

## s13b, s13c, s13d (-s13b-m8c3, -s13c-j2v7, -s13d-w6p4): the five fixes built, held with the reads

Answers: Q1 COUNT_DISTINCT is counts only; Q2 nothing ships now, all of it goes live with the reads at s12; Q3 the
manifest's words are 7b.2's; Q4 no backfill; Q5 the old repo-less review is left out of code_diff. s13b and s13c each
stopped at the plan guard (the contract file outside the scope; then the _pending_ migration's tables not under SQL);
s13d finished.

- Item 1 (simulation.js): find_kept_class "Check production for <what this run removes>, and list any that are already
  gone."; validate_removal "Check that removing the class X and its test class Y would succeed in production, running
  the named tests. Nothing is removed yet."; type_count "You type how many of them are still in production, at most N
  (...)"; the already-gone summary without the code. Tests in simulation.test.js and RunPage.test.jsx.
- Item 2 (readLabel.js): the GROUP BY exception gone (revision 5); IWH reads "Returns record values:
  actblue__APIID__c". readLabel, ApprovePage and ApproveFixture tests, the fixture's comment, and the salesforce-workflow
  skill (2026-12-05a: the label rule, EntityDefinition and FieldDefinition lookups).
- Contract copy (docs/7b-run-contract.md): revision 5 in the title and its line; section 9's label bullet and the
  SELECT-only bullet; the IWH example's label.
- Item 3:
  - the migration's record_run_outcome counts switchboard_check_results_gone in its three still_left reads and 264's
    carry-forward;
  - new switchboard_refresh_still_left(uuid), service role only, recomputes the logic request's still_left (and its
    removal pages') after a Check results run; refreshed false when there is no outcome or the run didn't pass;
  - the runner's /result calls it for a check_results phase, before the status. A refusal is noted, a missing function
    is noted, anything else gets a 503 retry. The reply carries still_left;
  - mcp: the "may name what Check results already removed" text replaced.
- Item 4 (switchboard-run-pages): /review answers 409 no_diff in plain words when Reviewed comes before the diff; the
  constraint's 23514 maps to the same words.
- Item 5: codeReviewProblems and record_code_review require repo (1 to 240); answered reviews are exempt on the page;
  the runner's code_diff skips reviews with no repo (index.ts and core.ts), typed string; the mcp description says so.
- Migration `_pending_sb3_runpages-w4p_still_left_repo.sql` (md5 guards 04c20e76…, f32ab8c9…, 34e7d701…; refuses if
  refresh_still_left exists; smoke check; conformance) and test 6, written, not queued, not claimed.
- Limits added: repo required, 1 to 240 characters, on record_switchboard_code_review (tool and database; blocks a
  review with no repo or a longer one); Reviewed before the diff refused in words (already refused by the constraint).
  Removed: none. Labels never refuse.
- Tests: functions 424 of 424; app 4,329 passed, 7 skipped; scripts 77 of 77; `CI=true npm run build` passed.

## s14 (sb3_runpages-w4p-s14-h9d2): the logic run pages' details for 7b.2 (read only)

Answers for helper_runs-m6t (7b.2), from the code at 7f306eb, in the s14 report: the phases' step codes and words, the
field mapping, and the manifest's step lists. Nothing changed.

## s15 (sb3_runpages-w4p-s15-e3k8): Salesforce's encoded query limit (contract revision 10, section 9)

Hub m12: task 1.rp1 has started; the switchboard repo's reads are in its main (00db43b), not installed, and it refuses
level in reads and org-setup links, so s12's deploy and Switchboard's reinstall go live together. s12 is cleared.

- queue_switchboard_sf_read (switchboard.ts sfReadPayload): the plain 20,000-character per-query check
  (SF_SOQL_MAX) is replaced by SF_SOQL_ENCODED_MAX 15,000, measured as encodeURIComponent(soql).length, what the
  helper's GET carries. Refusal: `Query "<label>" is <n> characters once encoded for the address; Salesforce's REST
  query limit is 15,000 (contract section 9). Shorten it or split it.` A lone surrogate, which encodeURIComponent
  can't encode, is refused as a broken character. Kept: 1 to 10 queries, the label rules, SELECT first, the payload's
  100,000.
- _pending_ reads migration: switchboard_sf_read_payload_ok has no per-query length now (soql only needs SELECT
  first); the payload's 100,000 stays. The comment and the smoke check say so (a 20,001-character query passes there).
  Test 5: p_soql_20001_ok_no_query_length, p_one_query_over_payload_refused, p_payload_95000_ok in place of the
  20,000 and 20,001 checks.
- mcp's description and the soql field say 15,000 once encoded, Salesforce's limit; both skills say it too
  (salesforce-workflow and sf-diagnose 2026-12-06a).
- Left as is: the run request's check.query (a SELECT of at most 20,000, contract section 4) is another rule;
  switchboard_sf_read_log.query_text stays at most 20,000 (an encoded 15,000 is never longer as typed);
  src/switchboard/ApproveFixture.jsx still shows a 20,000-character query for the page layout (outside s15's scope).
- Tests: functions 425 of 425 (switchboard 105, runner 212, switchboard-runs 30, mcp 55, run-pages 23); app 4,329
  passed, 7 skipped; scripts 77 of 77; `CI=true npm run build` passed.

## s12 and s12b (sb3_runpages-w4p-s12-n5r1, -s12b-c7t5): migrations 271 and 272 queued with tests 5 and 6

- s12: drift check none (main and origin/main still b532464, in HEAD). claims.cmd numbered reads 271
  (`271_reads.sql`) and still_left_repo 272 (`272_still_left_repo.sql`), without the thread's name, so the Write of
  271 stopped at the plan guard; s12b's scope named the files.
- s12b: 271 and 272 written from the _pending_ files (only the header lines differ), both _pending_ files deleted,
  tests 5 and 6 name them. Claimed db:fn:switchboard_sf_read_payload_ok, _actions_guard, _take_sf_result,
  _record_run_outcome, _record_code_review, _refresh_still_left, db:table:switchboard_actions, _sf_results,
  _sf_read_log, _run_requests, _code_reviews and db:deploy (held until s12c's Checkpoint).
- md5s live, all six as expected (e4dd3f25…, 759e55a3…, 7d14ad46…, 04c20e76…, f32ab8c9…, 34e7d701…), and
  switchboard_refresh_still_left doesn't exist yet.
- Queued, in order (queued is not applied; each link after the one before passed):
  1. 271: 15c7cf46-c657-4432-a14e-6808803678ad
  2. test 5 (--test): 096580a9-3be5-447d-b841-9b91ffd12320
  3. 272: 38eb0e41-4dd0-4487-ab72-20ec21b9a852
  4. test 6 (--test): 6223e4c8-e632-4096-a74a-4486636d595e

## s12c (sb3_runpages-w4p-s12c-f8w3): deploys, and test fixes

- 271 and 272 applied, smoke checks passed, conformance CONFORMANT (Alex). Tests 5 and 6 stopped in setup.
- Deployed, in order, holding db:deploy: switchboard-runner, mcp, switchboard-run-pages, each "Deployed Functions.".
- The /queue 401 check was not run: the claims guard refused `curl.exe -s -o NUL ...` (the -o NUL counts as a file
  write). Not retried.
- Test 5: `to_jsonb(E'a\tb')` becomes `to_jsonb(E'a\tb'::text)` (p_label_control_refused). No other bare-literal
  to_jsonb in the file; the `'...' || repeat(...)` arguments are already text.
- Test 6: the used links in setups s and o now set `desktop = '{"answer": "running", "panel": true, "helper": true}'`
  (switchboard_run_links_check1: used_at needs desktop). No check's expectation changed.
- Queued (--test): test 5 ba9a7f6b-b230-4dbd-9b1f-fef23b670afe, test 6 8e88f9e5-4ea5-4427-aacf-38c3ff355807.
- Function tests 425/425; `CI=true npm run build` passed.

## s12d (sb3_runpages-w4p-s12d-p6v2): test 6's setup audited

- Test 5 passed 41/41. Test 6 stopped in setup on switchboard_run_requests_outcome_whole: the removal page was
  inserted with outcome but no outcome_run_id or outcome_recorded_at.
- Read live (get_sql_read): every CHECK, trigger, unique index, foreign key and NOT NULL-without-default on
  switchboard_run_requests, _run_links, _actions, _runs and _code_reviews. Triggers: switchboard_actions_guard (sf_run
  becomes consumed, needs_click set, picked_up_at once) and the audit triggers. outcome_run_id has no foreign key.
- Fix: the removal page gets its own link, sf_run action (failed) and finished run (ok false, pass false), its link
  used with the desktop answer, then outcome {still_left}, outcome_run_id and outcome_recorded_at together. It keeps
  an outcome because switchboard_refresh_still_left updates only removal pages whose outcome is not null, and s1, s2
  and s4 read the page's still_left. A failed run removed nothing, so no remove key changes the logic request's read.
- Every other setup row in s, o and r already met every constraint. No check's expectation changed.
- Queued (--test): test 6 4e77ce2c-82ef-46f3-9e54-e1225c8a736f.

## s17 (sb3_runpages-w4p-s17-k8t3): 2.rp1 plan, read-only (contract revision 20)

1. Records: in main and live. Runner retry of {report_refused} (core.ts :1246, 0e89d92); 269's code_reviews columns
   and switchboard_record_code_diff exist; 268's multi-undo refusal is in the live queue_run_request (270 carries it).
   Runner v43, mcp v254, run-pages v5 deployed 2026-12-06 13:04-13:05, after 0661cfe; no function change since.
2. Left-out list and outcome.resend: outcome keys stopped and resend aren't whitelisted by 272, so no SQL. Runner:
   shape check for stopped.left_out and write.resend {backup_retaken, count, left_out} (Id 15/18, kind gone|edited|
   new|unknown, changed_by name or User Id, changed_at ISO), else {report_refused}. runContract outcomeView + RunPage
   list (stopped and resend pages); backupRetakenLine reads outcome.resend.backup_retaken. Simulations for both.
3. Wording: RunPage :996 "moved further than diagnosis allowed" -> a stop from Alex's own edit says so. Needs the
   signal: a left_out record changed_by Alex (by User Id); confirm with the hub.
4. Resend link (rev 19): migration M1. switchboard_run_links.resend_of (action id); issue_run_link takes p_resend
   (allowed on an approved request only when the outcome is a resendable stop, retry_run's v_fresh test, and no live
   link); consume_run_link p_mode 'resend' runs retry_run's p_count gates (shared helper fn) and inserts the sf_run
   action = stopped action's payload || {count, link_id: new link}; retry_run keeps "not started" only, p_count refused
   with a pointer to the resend link; run_preview returns link kind and the stop. Pages: stopped page drops the count
   box, closes once the resend's run starts; resend page shows stop, left-out, count box. mcp issue tool + skill.
5. Q49: retry_run's raise rolls back, so a refused retry keeps stopped.fresh. Gap: once a resend is accepted and the
   module refuses the count, the link's newest action is the resend, whose run isn't outcome_run_id, so v_fresh is null
   and the count can't be typed again (the page's freshRetry still offers it). Fix in M1 (fresh read from the
   request's outcome, not tied to the newest action) and a test 7 case.
6. Q50/Q57: 259 :1515 and runner core.ts :1128 both require keep_test_records; drop it for ok true, pass false,
   failed_check rehearsal. Per-object sets (children first) change kept_test_records' shape, the delete page's sums
   (retry_run, consume) and its steps: M2, with item 8; the delete page's steps wait on 2.sw7.
7. Selection: exists: WHERE correction reruns the full pre-check (records_filter); per_row values change is refused by
   every edit kind (a new request). Missing: OFFSET, GROUP BY, HAVING, FOR UPDATE|VIEW|REFERENCE, UPDATE TRACKING|
   VIEWSTAT, WITH: add to whereOwnClause and switchboard_where_own_clause (quoted text already ignored) and the
   message in run_request_shape_problem :215, mcp description. In M1.
8. 2.sw3 queue side (confirm shape with the hub): rehearsal.test_records [{object, soql}] in 270 :345 and
   runContract; expect pick/skip values unique (Q58). M2.

Steps: s18 build M1 side (items 2, 3, 4, 5, 7; _pending_ SQL + test 7, not queued), s19 db (sync, claim, number,
queue M1 + test 7, then deploy runner, mcp, run-pages), s20 Checkpoint; s21-s23 the same for M2 (items 6, 8) after
the hub's shape and 2.sw7.

## s18 (sb3_runpages-w4p-s18-j6n2): stopped at the plan guard

- Claimed: the _pending_ resend_link file, test 7, salesforce-workflow SKILL.md (one claim).
- Live md5s read (get_sql_read) and matched against the repo text: where_own_clause 429d58e6…, shape_problem
  bb2b0ab2…, retry_run 617285fb…, run_preview c7eeab7d… (all 270), issue_run_link d3682ce2… (250).
- The Write of the _pending_ migration was refused by the plan guard: the full bodies it copies unchanged read
  switchboard_run_samples (run_preview deletes an expired sample), switchboard_code_reviews (preview, retry_run, the
  resend function) and switchboard_settings (issue_run_link's link_base_url), none named under SQL.
- Design within M1 (for the follow-up): a new switchboard_resend_run_link(token, fingerprint, desktop, count) is the
  resend link's Approve, not a consume_run_link mode, so consume's 35,000-character body isn't copied and changed. With
  a used link on the request, consume's "already approved through another link" check already refuses Approve and
  Deploy and count on a resend link. switchboard_resend_stop(uuid) is the shared test (Q49's fix inside it). /resend
  with a count goes to the new function when the preview shows link.resend_of, so liveSource.js and its test (not in
  scope) stay as they are.

## s18b (sb3_runpages-w4p-s18b-w3d5): M1 built, not queued, not deployed

- M1, `_pending_sb3_runpages-w4p_resend_link.sql`: resend_of on run links; switchboard_resend_stop (Q49 inside);
  issue_run_link with p_resend; switchboard_resend_run_link (the resend link's Approve, every write gate again);
  retry_run refuses p_count; run_preview adds link.resend_of, resend, resent_at; the WHERE words in where_own_clause
  and shape_problem. md5 guards, a self-undoing smoke check, then conformance. Test 7 written, not queued.
- Cold review fixes: resend_stop needs the stopped link used at the request's current version (consume's "another
  link" refusal is per version); "nothing ran" counts only with nothing changed; resent_at matches any of the link's
  actions; the resend function raises if the stopped action is gone; the page says "resent" after the resend recorded
  its own outcome, and drops "After you approve" on a resend link with nothing to resend. Test 7 adds i5b and q1b.
- Pages: stopped page takes no count (neutral stopReason, left-out list, "ask Claude for a resend link"); an unused
  resend link takes the typed count, with no Approve and no Don't run; outcome.resend shown. Runner checks
  write.stopped.left_out and write.resend. run-pages sends a count to switchboard_resend_run_link on a resend link.
  issue tool takes resend; mcp description and salesforce-workflow (2026-12-08a) say when to offer it.
- Open: test 2's f-checks (retry_run with a count) and its '7b.1' comment check fail once M1 is applied; test 7 calls
  switchboard_resend_stop (service_role only) directly; an unused resend link has no Don't run, so a lost one blocks
  a new link until the checks expire; changed_at must be Z or +HH:MM (Salesforce gives +0000): confirm the module's.

## s18c (sb3_runpages-w4p-s18c-h7q1): Alex's answers to s18b's open points

- changed_at accepts Salesforce's +HHMM (+0000) as well as Z and +HH:MM (runContract ISO_AT; the runner uses the
  same check). The migration doesn't check the format. Tests in runContract.test.js and the runner's core.test.mjs.
- No cancel on an unused resend link (Alex): it expires on its own.
- Test 7's role: a --test run goes through switchboard-runner's runSql, on SUPABASE_DB_URL as postgres, the
  functions' owner; tests set only the JWT claims. Test 6 calls the service-role-only switchboard_refresh_still_left
  the same way and passed, so test 7 is unchanged apart from a comment saying so.
- Local test (worktree folder, `npm start`): http://localhost:3000/run-sim/dataop-stopped-left-out,
  /run-sim/dataop-resend-link, /run-sim/dataop-resend-done (and -stopped-fresh-outside, -stopped-resent,
  -stopped-resent-done, -resend-link-replaced).
- Short review (15:50:45-15:51:46): Safari may not parse +0000 or 4 to 6 fraction digits, so outcomeView now gives
  the page changed_at in the strict form (isoStrict: .sss and +HH:MM); a missing space in test 7 fixed. The role claim
  was confirmed. The guard refused `node -e` (a Date.parse check); not retried, covered by the unit tests instead.

## s18d (sb3_runpages-w4p-s18d-b2x6): the resend link's page says its fresh count

- Alex's local test of s18c: the stopped page and the resend's outcome pass; the resend link's page still said 45
  (the approved count) in its steps, "Known before" and "After you approve".
- runContract `resendShown(r, count)`: a display copy with counts, the manifest's records count, the type_count and
  write steps' words and the headline at the fresh count; "Known before you send"; "After you send" says the terminal
  runs the checks before the write again, then asks for the count typed here. RunPage draws `shown` for display only;
  the stored request still drives every check. The original page is unchanged.
- The helper on a resend (switchboard repo, read only): sfrun.mjs:342-348 refuses link.resend_count unless it is the
  stop's fresh count, before any org; write.mjs:667-681 type_count then asks in the terminal for
  state.toWrite.length, the resend's fresh Ids, i.e. the same fresh count. So Alex types 43 twice.
- Left: the selection's own words ("The 45 Ids diagnosis listed", "45 Ids listed") stay, since the resend selects from
  them; the shell's "Approval required" bar (look.js, out of scope) still shows, as on Check results.
- Short review (16:06:11-16:07:30): the swap skipped a number beside a letter, hyphen, colon or decimal point only
  partly, and missed expected when it differs from total; both fixed with tests. Upsert and multi keep their split
  counts (30 to update, 15 to create) beside the fresh total; the module resends only a single-object update
  (write.mjs:607), so those pages don't arise today.
- Waits on 2.sw7: the resend's own step words (the backup retaken just before the write) come from the module's
  manifest; not built here.

## s18e (sb3_runpages-w4p-s18e-q7nd): the stop's neutral sentence, and a finished resend link page

- Item 1, a resend outside the tolerance: allowed, so unchanged. docs/7b-run-contract.md:63 (the prompt's
  claude/7b-run-contract.md doesn't exist; no revision 20 text is in this repo or switchboard's): "On a stop, the page
  comes back to the same screen with `outcome.stopped.fresh {count, inside_tolerance}` (7b.2 supplies it) and Alex may
  type the correct count". switchboard_resend_stop only needs inside_tolerance to be a boolean; switchboard's
  org.test.mjs:10 resends at inside_tolerance false. The second offer on dataop-stopped-fresh-outside is the
  simulated outcome.next (the module's words), left as it is.
- Item 2 (hub m65): runContract `STOP_CHANGED`; `stopReason` now always opens "Some records changed after the
  pre-check, so the count no longer matches.", adds "They are listed below." when there is a list, then the found
  count, inside or OUTSIDE. Drawn above the left-out list and in the retry box. No "diagnosis allowed".
- Item 3: the finished resend link page existed (dataop-resend-done, Z times only); added dataop-resend-link-done,
  3 left out (edited, gone, new), the new one at 2026-11-23T14:09:02.000+0000, shown as a local time.
- s17 item 3's "a stop from Alex's own edit says so" is superseded: the sentence never says who changed them.
- Cold review (16:20:23-16:21:51, read only): no bugs; fixed four test gaps (the strict +0000 form, the retry box's
  order and full sentence, the sentence once, a leftOut not an array) and the new scenario's summary (3 left out).
  Left: "nothing changed. Some records changed" in the retry box (wording not in this step's brief), and
  docs/7b-run-contract.md:63 still says the stopped page takes the count (out of scope; stale since revision 19).

## s19 (sb3_runpages-w4p-s19-h3vm): M1's database step, prepared

- Drift: main is 71577e5, already in this branch (2c86b25 sits on it). Since 272 (c410de0) the only migration or
  function change on main is e3a9e99's switchboard-panel/core.ts (a run tag regex): none of switchboard_run_links or
  the seven functions. No re-plan.
- Claimed: db:table:switchboard_run_links; db:fn: issue_run_link, resend_run_link, resend_stop, retry_run,
  run_preview, where_own_clause, run_request_shape_problem; db:deploy. All were free.
- number-migration writes no file (its help says so), so it ran: 273, supabase/migrations/273_resend_link.sql; it
  claimed db:migration:273 and that path.
- md5 check: queued with --test from a scratchpad file (no repo file in scope), action
  aa9359f9-0104-4b3c-be85-23d72b80df82; returns each function's live md5 beside the guard's, and matches.

## s19b (sb3_runpages-w4p-s19b-r8kc): 273 written and queued, with test 7

- md5 check run dd7eac8f: all five match. 273_resend_link.sql written from the _pending_ file (a diff showed only the
  header differed), the _pending_ file deleted. It ends with platform_check_conformance(); every new or replaced
  function has its revoke and grant.
- Test 2: f1, f2, f4, f5 now check retry_run's refusal of any count (first, in words, nothing written); f3 and f6
  unchanged; the comments check reads 2.rp1 on retry_run; r_where_own_select and r_where_own_order_by expect 273's
  WHERE message. Test 7's header names 273.
- Cold review (16:55:14-16:58:22, read only): fixed test 2's two WHERE messages (would have failed), the smoke check's
  null-safe shape test, and issue_run_link's service_role grant (the dropped one had it). Left: run_preview's comment
  doesn't name resend or resent_at. Deploy order: 273 before mcp.
- Queued: 273, b0ab3cd1-e537-4776-bf6e-2169a65c4dd6; test 7 (--test), dba3945d-5bd4-44f0-ad75-8bef90264c50.

## s19c (sb3_runpages-w4p-s19c-m2tw): deployed

- 273 applied (run 039b6166, smoke check passed, CONFORMANT, 123 tables); test 7 passed 44/44 (run 47fa0564); hub
  cleared the deploys in sb_dataruns3-h4q-m67.
- main and origin/main (71577e5) are in this branch. Deployed in order, each "Deployed Functions.":
  switchboard-runner, mcp (--no-verify-jwt), switchboard-run-pages.
- check_platform_conformance: CONFORMANT, all 123 non-exempt public tables, anon reaches nothing undecided.
- Test 2 queued with --test: 626c1e5e-8477-4ba4-b73d-c1f30c03060a.

## s20 (sb3_runpages-w4p-s20-v6jd): M1 done; M2 waits on the hub

- M1 (s18 to s20) is done and live: 273_resend_link.sql applied (run 039b6166, smoke check passed, CONFORMANT, 123
  tables); test 7 passed 44/44 (run 47fa0564); test 2 passed 87/87 after 273 (run d32ad86e); switchboard-runner, mcp
  and switchboard-run-pages deployed 2026-12-08 17:02; CONFORMANT. Checkpoint by link after this step.
- Hub m67: docs/7b-run-contract.md is now one line; the contract lives only in the Project doc claude/7b-run-contract.md.
- M2 (s21 to s23: s17 items 6 and 8) waits on the hub's revision 22 of contract section 5 (2.sw3's shape).

## s21 (sb3_runpages-w4p-s21-k8pz): M2a plan, read only (hub m69: M2a now, M2b Q50/Q57 after)

M1 is in main (a9f89dd). M2a is the queue's side of 2.sw3, revision 22 of section 5.
1. Where the rehearsal, keep_test_records and the manifest are checked today:
   - DB switchboard_run_request_shape_problem (live from 273): rehearsal {setup?, test_records, expect};
     test_records a string SELECT (273:1047); expect key_field, pick, skip, values not checked for duplicates; setup
     1 to 10 {insert: {object, file, sha256}}, file any text. Called by switchboard_queue_run_request (270:668) and
     switchboard_correct_run_request (270:1521, as the base page). Both are live from 270.
   - DB queue (270): keep_test_records (270:611-636). The data operation's rehearsal must equal its pre-check's
     (270:1205, jsonb_strip_nulls compare): shape-blind, unchanged. The manifest isn't checked in the database
     (270:1329-1334: "their shape is the tool's").
   - runContract.js: rehearsalShapeProblems (1460-1477), the same rules; keep_test_records (1715-1720, 1824);
     manifestShapeProblems (1126-1168): MANIFEST_KEYS has no setup, so any manifest.setup is "leave out setup";
     rehearsalView (1519-1526) and RunPage.jsx:195-217 draw test_records as one SELECT.
   - The mcp tool (switchboard-runs.ts:122, 174, 205) runs requestProblems and manifestProblems first;
     mcp/index.ts:3672 describes the rehearsal. The runner bundles runContract but checks only kept_test_records
     (core.ts:1125-1142, M2b). simulation.js:191 and 566 use the string shape.
2. Changes: the shape function's rehearsal section and runContract's rehearsalShapeProblems get revision 22's rules
   (list, one per object, operation.object present, SELECT ... Id ... FROM that object, unique pick/skip, bare set-up
   file name, no set-up on a logic run or with keep_test_records); manifestShapeProblems adds setup {layers} only
   with rehearsal.setup: a non-empty list of non-empty lists of whole numbers, 1 to setup's length, each once; refused
   without set-up. The same rule for rerun_manifest and base_manifest. Page and simulation show a list.
3. tA1 to tA3: the words match runContract run in the mcp tool (rehearsalShapeProblems' string test, and
   manifestShapeProblems' "leave out setup"), so no request row was written. The exact refusal needs the helper's
   report (its run tag), which I didn't have.
4. Old string-shape data: a pre-check queued before M2a whose data operation is queued after would be refused,
   since the data operation carries the string unchanged; so would a correction of it, or a "Run the pre-check and
   rehearsal again". Whether any such live request exists needs a read of switchboard_run_requests (not run: no SQL).
5. Tests: new 8_rehearsal_shape_test.sql; tests 2 (fixtures 43, 57) and 7 (fixture 34) use the string shape on
   pre-checks and would fail after M2a; runContract.test.js, simulation.test.js, RunPage.test.jsx,
   switchboard-runs.test.mjs:99, mcp index.test.mjs. h6v's tests 10 to 18 also use it (another thread's, history).

## s21b (sb3_runpages-w4p-s21b-t3wq): M2a built (contract 5, revision 22; hub m72), not queued, not deployed

- runContract.js: testRecordsSelect (brackets dropped, white space one space, "select <fields> from <Object>");
  rehearsalShapeProblems in the database's order: keys; setup (1 to 10, bare file name, hex sha256); set-up on a
  logic run; set-up with keep_test_records; test_records a list (one per object, case ignored); the first entry not
  a SELECT with Id FROM its object; a missing entry (operation's object, then each set-up step's, once the set-up is
  whole); the key field in the operation object's SELECT; expect; Q58 (compared as text). The string is refused.
  setupLayersOk, and manifestShapeProblems takes setup {layers} only with rehearsal.setup (each step once), on
  manifest, rerun_manifest and base_manifest. Assumption: a request with set-up needs manifest.setup in a whole
  manifest (simManifest gives one step per layer).
- RunPage.jsx: "The TEST records it made, by object:", one row per object with its SELECT.
- simulation.js: list fixtures; precheck-rehearsal-setup now donors then gifts, two layers; the logic-writes
  scenario lost its set-up (refused on a logic run); delete_test says "queries find"; keep_test one wording.
- mcp/index.ts: the REHEARSAL paragraph in revision 22's words.
- _pending_sb3_runpages-w4p_rehearsal_shape.sql: shape_problem only, 273's body with section 5 replaced; md5 guard
  placeholder TO-BE-MEASURED-AT-s22 (fails on purpose until filled); grants, comment, smoke check, conformance.
- Test 8 (every rule, accepted and refused, the queue's words, comment, grants, conformance); tests 2 (fixtures, a4,
  a6, r_setup_11's words) and 7 (fixture, case p) on the list shape.
- Not touched: h6v's tests under supabase/tests/sb3_pages-h6v/ (10, 11, 12, 13, 14, 15, 17, 18) use the string
  shape and will fail after M2a: the hub's to route.
- Cold review (17:34:29 to 17:39:13): 6 findings. Fixed: ASCII-only white space and lower case in JS and SQL (a
  no-break space case in both tests), the mcp key-field wording. Noted: Q58 with exponent numbers (migration
  comment); old string-shape requests (a read in s22); h6v's tests (above).

## s22 (sb3_runpages-w4p-s22-n5rb): M2a's database step begun (hub m74 gave the slot), the read queued

- Drift: origin/main is a9f89dd, already this branch's HEAD; nothing since 273 touches shape_problem, queue, correct
  or switchboard_run_requests. No re-plan.
- Claimed (all free): db:fn:switchboard_run_request_shape_problem, db:deploy, and h6v's eight tests (10, 11, 12, 13,
  14, 15, 17, 18 under supabase/tests/sb3_pages-h6v/; the hub gave them to this thread).
- The read, queued with --test from a scratchpad file (no repo file in scope, as at s19): action
  f9985067-e260-4bab-bd9f-545ae2dc1fa7. It returns shape_problem's live md5 and every request with a string
  test_records (id, project_code, page, created_at, simulation) and their count. The hub expects only
  helper_runs-m6t's ten finished requests of Dec 7 and 8; anything else stops for Alex.

## s22b (sb3_runpages-w4p-s22b-w9gc): 274 written and queued, with tests 8, 2 and 7

- The read (run 5286313b): md5 9bd183a818ad8a5de70a7668c03c2812; 10 string-shape requests, all helper_runs-m6t,
  finished (hub m74). number-migration gave 274 (db:migration:274 claimed).
- supabase/migrations/274_rehearsal_shape.sql: the _pending_ file with the md5 in its guard and 274 in its header,
  nothing else; the _pending_ file deleted; test 8's header names 274.
- h6v's eight tests: not changed, not queued. None has a rehearsal block or rehearsal.test_records (s21's count
  matched keep_test_records, kept_test_records and predicted.test_records). They use pre-7b shapes
  (operation.field/value; logic with fields, no writes or batch_size) that 270 already refuses, so they need more
  than the list form: the hub's to decide.
- Queued, in run order: 274 3b3df2a0-5556-46fc-a45b-872c316ef353; test 8 18f84896-6d9c-449b-b0b2-c19bebda5471;
  test 2 2c7221a7-1750-416b-a231-7f62ee9cd49a; test 7 2b2c8cf1-8c6e-4ad3-817c-e5f9b1b73cca.
- Cold review (07:30:52 to 07:34:11): nothing blocking; the h6v claims confirmed file by file. Open, not fixed (274
  unchanged): runContract.js trims each SELECT field with JS trim(), which drops a no-break space that 274's btrim
  keeps, so "SELECT Id<NBSP>, Name" passes the page and is refused by the queue (fails safe; runContract.js is not
  in s22b's scope: a later step). Noted: non-ASCII lower case (negligible); the queue runner's one-transaction
  behaviour, which 273's guard already relied on.

## s22c (sb3_runpages-w4p-s22c-d4hx): M2a deployed

- 274 applied (run 4ee28137: guard matched, smoke check passed, CONFORMANT); tests 8 51/51 (652709f8), 2 87/87
  (e1d7e9b1), 7 44/44 (26b48595).
- origin/main (a9f89dd) is in this branch. Deployed, in order: mcp (--no-verify-jwt), then switchboard-runner; both
  "Deployed Functions." Conformance: CONFORMANT, all 123 non-exempt public tables.
- Still open for a later step: runContract.js's field trim and the no-break space (s22b review); h6v's eight stale
  tests (hub to retire or rewrite).

## s24 (sb3_runpages-w4p-s24-p2vk): M2b plan, read only (hub m77)

After s23: no db: claim held (claims.cmd status). Free (check): the _pending_ kept_sets file, test 9, and db:fn
record_kept_test_records, queue_run_request, consume_run_link, retry_run, run_preview, and db:deploy.

A and B, what changes (live body's migration for s26's md5 guard):
- switchboard_record_kept_test_records (259 :1468): Q50, a run without keep_test_records records only on ok true,
  pass false, failed_check rehearsal (1534 limited to a pass); the body's per-object shape, one set per object,
  stored {run_id, run_tag, object, count, sandbox, position, left_after_stop, recorded_at, deleted_by}.
- switchboard_queue_run_request (270 :498), delete page :1099-1116: sums unchanged (per-object counts add up); run
  ids distinct (one run now has several sets); per-object counts checked against the page's request (Q3).
- switchboard_consume_run_link (270 :1794) :1997-2010 and switchboard_retry_run (273 :398) :469-482: the same.
- switchboard_run_preview (273 :610): changes only if the run's body becomes a list (:739 keeps an object only), or
  if the hub picks Q3's preview option.
- No change: record_run_outcome (272; marks every set of test_run_ids, all or nothing), correct_run_request (270),
  shape_problem (274; the delete page skips section 1).
- Runner core.ts :1125-1142 (the Q50 rule at :1127, the shape), :1466/:1487/:1568 (isPlain); index.ts comment :70.
- runContract.js keptSet/keptTestLine :788-806 (by sandbox and object; "left after the stop" for Q50 sets), the
  delete page's per-object rows children first; RunPage.jsx; simulation.js keptPrecheck/deleteTestPage :331-360.
- mcp index.ts :3690 (delete page: operation, counts) and its test.
- Helper side (switchboard repo): 2.sw10 is not built. helper/lib/core.mjs only sends {count, sandbox}; the module
  saves rehearsal-ids-<object>.csv (2.sw3 step 5) but records nothing per object yet (2.sw10 (b) waits on M2b).
C: runContract.js :1492 `.map((f) => f.trim())` becomes `f.replace(/^ +| +$/g, '')` (SQL_SPACE already made ASCII
  white space one space; btrim trims spaces only), with a runContract.test.js case (a field ending in U+00A0 refused).
D: review agent, 436 checks across the eight files: 27 covered, 10 obsolete, 10 wiring, 6 partly, 383 uncovered.
  None can be deleted whole. 10_slice2b (96 uncovered) is exactly the kept sets and the delete page, which M2b
  changes: fold its checks into test 9 on new-shape fixtures and delete 10. 11-18 (287 uncovered: reads and
  cannot_undo, logic runs and the removal page, id_file, already_gone, carry-over, base_manifest, org_type label)
  are outside M2b: a separate task (about 3 to 4 steps), the hub's call. Their file-wide failure is the 3-argument
  retry_run grant check (10 :80, 12, 14) and direct logic approval, now refused.

Tests: new 9_kept_sets_test.sql (10's kept and delete-page checks rewritten, plus Q50 and per-object sets, children
first, sums, a stale page after a set changes, outcome marks every object's set). Test 2 unchanged unless Q3 adds
request keys. JS: runContract.test.js, RunPage.test.jsx, simulation.test.js, runner core.test.mjs :2721-2862,
mcp index.test.mjs.

Fit: 3 steps (s25 build, s26 migration and deploys, s27 Checkpoint) if 11-18 are left out; s25 is large (about 60m).
Questions for the hub: Q1 the runner body shape; Q2 the old {count, sandbox}; Q3 the delete page per object; Q4
order across runs; Q5 partial deletes; Q6 marking Q50 sets; Q7 11-18 as their own task.

## s25 (sb3_runpages-w4p-s25-c7mf): M2b built (contract 5 revision 24; hub m78), not numbered, not queued, not deployed

- _pending_sb3_runpages-w4p_kept_sets.sql: record_kept_test_records takes {sandbox, objects: [{object, count}]} only
  (old shape refused), one set per object with position and left_after_stop, Q50 (no keep: only a stop at the
  rehearsal). New switchboard_kept_by_object (merge by object, children first across runs: a topological order of
  each run's own order, then the name, case ignored, "C"). New trigger switchboard_run_requests_kept_counts, before
  insert or update of request (when by_object changes): a delete page's counts.by_object must equal it.
- Deviation from s24's plan: the queue (270), consume (270) and retry (273) are NOT replaced and test_run_ids keeps one
  entry per set (not distinct). The trigger checks by_object after the queue's own checks; consume and retry compare
  the total and run ids, which fixes the sets. The guard takes md5s of those three and of the outcome (272) too.
  run_preview is not needed: the page reads counts.by_object from the request.
- Runner core.ts: new body shape, old refused, Q50, object membership. App: keptByObject, keptTestLines (kept / left
  after the stop), deleteObjectsView, the delete page's per-object rows, by_object in requestProblems, the NBSP trim.
  Sims: /run-sim/delete-test-data-two-objects, /run-sim/precheck-left-after-stop. mcp description in revision 24's words.
- Test 9 written; 10_slice2b deleted.
- Cold review (11:22:01-11:27:32): 4 findings, all fixed: the cross-run order (smallest position was wrong when a
  parent stood alone at 0 in a later run); one object other than the operation's in whatChanges; the trigger on
  update; the guard's extra bodies. Nits fixed: deleted_by as null, a position only when whole.
- Out of scope, failing: supabase/functions/_shared/tools/switchboard-runs.test.mjs, 2 of 31, its delete-page fixture
  (line 318) has no by_object. Fix: counts: { expected: 7, by_object: [{ object: "Gift__c", count: 7 }] }. Needs the
  scope widened (fixed at s25b).

## s26 (sb3_runpages-w4p-s26-x5qb): 275 numbered and queued, with tests 9, 8, 2 and 7 (hub m83)

- Drift: none; main is this worktree's HEAD (307b0c7), nothing since 274.
- Claimed db:table:switchboard_run_requests, db:fn:switchboard_record_kept_test_records, db:fn:switchboard_kept_by_object,
  db:fn:switchboard_run_requests_kept_counts, db:deploy; number-migration gave 275 (db:migration:275).
- 275_kept_sets.sql = the _pending_ file with 275 and the five md5s read at 11:41; the _pending_ file deleted.
- Queued in run order: 275 e3b75fd3-7d62-403f-b9db-b47e6e256f12; test 9 187307b5-b584-4f6e-ac6d-abcf70aa2aa1;
  test 8 256a6901-9192-44a7-82a4-be98e65f64ac; test 2 22f494ab-0af9-4d90-b6aa-c16496a4d8b2;
  test 7 691e5fc4-6c89-4850-ab8e-66de082d8e52.
- Test 9's line 2 still names the _pending_ file (a comment); test 9 was not in s26's scope: fix at s27.

## s36 (sb3_runpages-w4p-s36-k5wz): the replacements pass; the replaced h6v tests deleted

Results (Alex, s36 prompt): test 13 passed 36/36, test 14 177/177, test 15 111/111.

Deleted from supabase/tests/sb3_pages-h6v/: 11_reads_cannot_undo, 12_logic_runs, 13_logic_fixes, 14_already_gone,
15_keep_left, 16_sf_read_queries and 18_org_type_label (_test.sql). The deletions were made without git rm, since
git rm stages them and the Switchboard rules allow no state-changing git command; they are left unstaged.
17_manifest_words_test.sql stays for 2.sw7, and so do 1 to 9.

Names still found in the repo, all history, none changed: docs/progress-sb3_pages-h6v.md, the h6v spec (17.32.3),
the header comments of migrations 260 to 265 and 267, and the origin lines of tests 13 to 15.

## s35 (sb3_runpages-w4p-s35-q3bk): tests 13, 14 and 15 queued with --test

| Test | Action id |
|---|---|
| 13_data_op_reads_test.sql | eba0ec6c-48c1-40c8-aba8-92960759e28f |
| 14_logic_runs_test.sql | 070ad694-8309-4150-90f5-bebc86806c82 |
| 15_logic_outcome_test.sql | 80c64dc2-ea27-4bdd-a6fa-1623a0b12009 |

No test file changed. Queued is not run: the results come back to the chat.

## s34 (sb3_runpages-w4p-s34-f2ym): test 15 written from h6v 13, 14 and 15, not queued

supabase/tests/sb3_runpages-w4p/15_logic_outcome_test.sql: one shared setup of 21 logic data operations on test 14's
7b base (reviews with commit_full and diff, a passed Deploy and count, then Start), one project each. Sections, each
naming its h6v origin: h6v 13 (id_file none, the job's counts on 272's message, search, report_refused), h6v 14
(already_gone, its refusals, queue/consume/retry once what is left changed), h6v 15 (resend cases a to g). New: job
{id, started_at} refusals; Check results (refused before an outcome, a failed one refreshes nothing, a passed one closes
both, then refused again, the removal page refused, a resend carries nothing); both database-only keys refused.

Dropped: the comment checks; h6v 13's job_whole_nothing_left, now job_whole_carries_earlier_class (264's carry); the
60,000 counts (now 3); the filter selection; the three setup checks, now setup_all_started.

Cold review (read-only Agent; no tool was refused): no failing check traced. Wording findings 1 to 5 (a loop comment,
the live-body list, two new checks and the setup merge missing from the header, a migration number) fixed; v_run is
reset before the refusal loop. Unprotected setup calls left as they are, as at s33.

## s33 (sb3_runpages-w4p-s33-t8hw): test 14 written from h6v 12 and 18, not queued

supabase/tests/sb3_runpages-w4p/14_logic_runs_test.sql uses one 7b logic base:
- ids selection (soql for search input), operation.writes, class with input, batch_size and the rehearsal list;
- 270's step lists;
- reviews with commit_full and diff.

It keeps, each section naming its h6v item:
- from h6v 12: the queue, removal page, consume, outcome, evidence and correct checks;
- from h6v 18: the code_review label loop.

What is new:
- 7b shape refusals replace h6v's filter-only and operation.fields checks;
- batch size and rehearsal comparisons;
- a review with no diff refused;
- the job {id, started_at};
- a records_filter edit to a file refused.

Consume's class gate is tested through Deploy and count, which passes the same gate. Start runs after a passed Deploy and count (270, contract 7).

Dropped:
- the 50,000-record input rule;
- the filter-only selection;
- operation.fields' own checks;
- the comments_say_261/267 checks.

Cold review (read-only Agent; no tool was refused): it found no failing check. Its three findings:
- one drop (pre_search_over_50000_accepted) was not named in the header. Fixed.
- some refusals write no *_got entry when they fail. Left: this only costs a reason in the output.
- some set-up calls are unprotected, as in h6v. Left: each was traced as succeeding.

## s32 (sb3_runpages-w4p-s32-c7rd): test 13 written from h6v 11, not queued

supabase/tests/sb3_runpages-w4p/13_data_op_reads_test.sql, on 270's shapes and 277's shape check:
- item 0: a delete selected by soql and an update by values.one selected by ids, each pre-check with its rehearsal list.
  Knock-on counts may differ; the other count, expected, total, an operation detail, the selection (new), the rehearsal
  (new) and the values (new) are refused.
- item 1: the preview's run.reads.
- item 2: cannot_undo wording edits, as before. The check page drops rehearsal from the row and the edits, because a
  check carries none.
Dropped: the undelete (days_left) cases, removed at s51, and operation.field/value, gone at 270.
Cold review (read-only Agent; no tool was refused): it traced every check as passing. Two findings, both fixed:
- h6v's total-count case was lost; it is now delete_total_still_refused.
- the check-page guard pattern now matches its check's.
Claimed the file at the step, since the scope names it.

## 2.rp1 status (hub m101)

2.rp1 stays open. s17 to s30 are done; its step-list (manifest) parts wait on the helper's 2.sw7.

## s31 (sb3_runpages-w4p-s31-n4ge): 2.rp2 plan, the h6v tests 11 to 18 on today's contract (hub m101), read only

Common to 12 to 15 and 18: each queues its logic runs with selected_by {kind: filter} (gone at 270, contract 1) and
without operation.writes, batch_size or a list-shaped rehearsal (270 sections 3 and 7; 274), so every case now fails at
set-up. The functions under test (261 to 264, 267) are still live inside 270 and 272's bodies.
- 11_reads_cannot_undo (260): a data operation vs its pre-check (undelete days_left, a delete's knock-on counts),
  the preview's run.reads, the cannot_undo wording edit. Stale: undelete gone (s51), an update by operation.field (270
  section 2). Not covered by 2 to 12. Rewrite without the undelete parts.
- 12_logic_runs (261): logic queue, removal page, tests evidence, consume, correct, outcome. Stale: filter selection,
  no writes, batch_size or rehearsal. Test 2 covers the 7b logic shape only. Rewrite, on a shared 7b logic base.
- 13_logic_fixes (262), 14_already_gone (263), 15_keep_left (264): record_run_outcome on logic runs (id_file, the
  job's counts, report_refused, already_gone, what an earlier run left). Stale: the same logic set-up. Test 6 covers
  272's still_left repo only. Fold the three into one file on the shared base.
- 16_sf_read_queries (265): structured sf_read queries. Stale: 271 refuses 265's shapes on a new row; test 5 covers
  271 and 265's shapes on old rows. Retire.
- 17_manifest_words (266): manifests through a correction. Waits on 2.sw7 (the manifest): leave for later.
- 18_org_type_label (267): the code_review label by the target's org type. Stale: the logic set-up. Fold into the
  rewritten 12 (a few cases).

New files, in supabase/tests/sb3_runpages-w4p/, run in order:
- 13_data_op_reads_test.sql (from 11), 14_logic_runs_test.sql (from 12 and 18), 15_logic_outcome_test.sql (from 13,
  14 and 15). Each restates the checks it keeps, notes which h6v file and item each came from, and lists what it drops.
No migration and no deploy: tests only, queued with --test (no db: claims). Old h6v files 11 to 16 and 18 are deleted
only after their replacements pass, in a step of their own; 17 stays.
2.rp2 steps: s31 plan; s32 build 13; s33 build 14; s34 build 15; s35 queue 13 to 15 and fix; s36 delete the
replaced h6v files; s37 Checkpoint. Seven.

## s30d (sb3_runpages-w4p-s30d-v5qa): an insert-only multi's kept objects live (hub m99)

- 278 applied (CONFORMANT); tests passed: 12 17/17, 9 127/127.
- origin/main (3cd3edf) in HEAD; switchboard-runner deployed, holding db:deploy ("Deployed Functions."). No mcp
  deploy. check_platform_conformance: CONFORMANT, 123 tables. 2.rp1 is done once Alex's Checkpoint carries s30.

## s30c (sb3_runpages-w4p-s30c-j9xb): 278 numbered and queued, with tests 12 and 9 (hub m99)

- Drift: origin/main (3cd3edf, the s29 Checkpoint) in HEAD; only 277 since 276, not touching
  record_kept_test_records; the live body still has 275's words. Live md5 5ceaa9671e2be94b6907fedd516b011c.
- Claimed db:fn:switchboard_record_kept_test_records, db:deploy; number-migration gave 278 (db:migration:278).
- 278 written (diff against the _pending_ file: header and md5 only); _pending_ deleted; test 12 names 278; test 9's
  header and kept_other_object_refused pattern now in 278's words.
- Queued: 278 e0bd7e7b-b9e6-4bbc-bfb5-954bfff2a184; test 12 3fd7839c-1408-4571-b673-a61634f71249; test 9
  cecb2e11-e79b-46aa-b819-fbda09ef9bce.

## s30b (sb3_runpages-w4p-s30b-w2fk): an insert-only multi's kept objects built (hub m98), not numbered or queued

- supabase/migrations/_pending_sb3_runpages-w4p_multi_kept_objects.sql: 275's record_kept_test_records whole, v_names
  gaining operation.steps[].object in step order (between operation.object and test_records), refusal and comment
  reworded (diff checked); guard TO-BE-MEASURED-AT-s30c; grants service_role only; smoke check undone; conformance.
- Runner core.ts: the same list and words. core.test.mjs: a multi keeping its steps' objects (another spelling),
  a single insert and an update accepted; a stranger refused on each. Runner 215/215.
- Test 12 (new): m, q (Q50), i, u cases through queue, link, consume and hand-made runs; comment, grants, conformance.
- Test 9 pins 275's old refusal words (9_kept_sets_test.sql:219, kept_other_object_refused): it fails once the new
  migration is applied, and it is not in s30b's scope. s30c's scope must add it (one line) before queueing test 9.
- Out of scope (hub m98, Loose ends): trigger-made children of an insert.

## s30 (sb3_runpages-w4p-s30-p6jc): plan, an insert-only multi's kept objects (hub m95, m97), read only

Where a kept set's object is limited, and what changes:
1. Runner, switchboard-runner/core.ts, the kept_test_records check in the result checks (1150-1159): the allowed names
   become operation.object, then each operation.steps[].object, then rehearsal.test_records' objects; message "is not
   the request's operation object, a step's object or a rehearsal.test_records object." core.test.mjs: a multi keeps
   Account and Contact; an object not among its steps is refused.
2. switchboard_record_kept_test_records (latest body 275_kept_sets.sql:60-185): v_names gains the steps' objects in step
   order, between operation.object and test_records; the refusal and the comment say so. The sets keep the request's
   own spelling (v_names), as now.
3. switchboard_kept_by_object and the trigger switchboard_run_requests_kept_counts (275): no change. A multi's sets
   always carry their object; p_object (the pre-check's operation.object, null on a multi) is only for sets from
   before M2b.
4. run_preview's test_data_sets (276): no change, for the same reason (the fallback is for sets without an object).
5. runContract.js keptByObject (828) and the delete page (346-352, deleteObjectsView): no change. They read set
   objects; a delete page for a multi carries kind delete and operation.object (one of the objects, as the helper
   writes it), and the opening line names every object when there are two or more. No sims or mcp change.
Clean-up order: the helper reports objects children first; for a multi that is last step first (a step's refs name
earlier steps). The database orders by each run's positions, so nothing new is needed and nothing checks it against
the steps.
Gap for the hub: an insert or upsert whose trigger makes child records (e.g. Allocation__c) used to name them in
rehearsal.test_records; with no block (revision 25) only operation.object is allowed, so such children are refused.
Files (s30b): supabase/functions/switchboard-runner/core.ts, core.test.mjs; migration
supabase/migrations/_pending_sb3_runpages-w4p_multi_kept_objects.sql (replaces record_kept_test_records, md5 guard on
275's body, TO-BE-MEASURED at s30c); test supabase/tests/sb3_runpages-w4p/12_multi_kept_objects_test.sql. Claims at
s30c: db:fn:switchboard_record_kept_test_records, db:deploy. Deploys: switchboard-runner after the migration
is applied; no mcp.

## s29d (sb3_runpages-w4p-s29d-h3tn): revision 25 live (hub m95)

- 277 applied (CONFORMANT); tests passed: 11 49/49, 8 51/51, 2 87/87.
- origin/main (45a484a) in HEAD; mcp deployed with --no-verify-jwt, holding db:deploy ("Deployed Functions.").
  No runner deploy. check_platform_conformance: CONFORMANT, 123 tables.
- Next (hub m95): an insert-only multi's kept TEST records named by operation.steps[].object, in the runner and
  record_kept_test_records (s29b review finding 1); s30 plans it.

## s29c (sb3_runpages-w4p-s29c-m8vz): 277 numbered and queued, with tests 11, 8 and 2 (hub m95)

- Drift: origin/main (45a484a) is in HEAD; no migration after 276. The live function's md5 is
  225bfd103cfe513f82d6b290deed2c84, its body has 274's section 5 comment and not revision 25's words.
- The plan guard refused a read-only node check of 274's body md5 from the file ("undeclared update:
  supabase/migrations/274_rehearsal_shape.sql (via code it can't read)"); not retried. The guard in 277 is the live
  md5, so 277 runs only on the body that is live now.
- Claimed db:fn:switchboard_run_request_shape_problem, db:deploy; number-migration gave 277 (db:migration:277).
- Queued: 277 05741b80-7177-4068-91af-c3bb08a4d553; test 11 6e728e06-f82b-4663-babc-db156282c46d; test 8
  592e6a14-e423-4e1b-be98-e9b7212f7d2f; test 2 10b6cb53-1774-4fc8-88ba-fbb635f03206.

## s29b (sb3_runpages-w4p-s29b-r4wd): revision 25 built (hub m93), not numbered, not queued, not deployed

- Rule, database and app alike: "inserting" is an insert, an upsert, or a multi whose every step is one (by s39 a
  multi's steps are all inserts, so a multi is always inserting today). An inserting request with a rehearsal block,
  on a pre-check, data operation or correction, is refused: "Leave rehearsal out: an insert or an upsert carries no
  rehearsal block." "Add rehearsal" only when not inserting. A page that doesn't write keeps its own words first.
- supabase/migrations/_pending_sb3_runpages-w4p_insert_no_rehearsal.sql: 274's function whole, plus v_ins and
  section 5's two changes (checked with diff). Guard md5 TO-BE-MEASURED-AT-s29c. The comment keeps "section 5
  revision 22" (test 8 looks for it) and adds revision 25. Smoke check (undone), conformance.
- runContract.js requestProblems: the same. Sims: the dataop() helper drops REHEARSAL on insert, upsert and multi,
  so dataop-insert, -upsert, -multi, pretend-dataop-multi-refs and the pretend pre-checks made from them carry none.
- mcp index.ts: the REHEARSAL text says it; index.test.mjs asserts it. switchboard-runs.test.mjs: BY_FILE carries
  no block, and a new test refuses an insert with one before the database.
- Test 11 (new). Tests 2 and 8 unchanged: test 2's only insert case is refused in section 2 first; test 8 has none.

## s29 (sb3_runpages-w4p-s29-k7qm): plan for contract revision 25 (hub m90), read only

Rule: update, delete and logic pre-checks (and corrections) carry the rehearsal block, as now. An insert or
upsert carries none, and one that has it is refused. Today the block is required by page and step
(rehearse_operation), whatever the kind, so the helper's tB1-pre, tB2-base-pre and tB3-pre were refused.

Where it is checked, and what changes:
1. switchboard_run_request_shape_problem, section 5 (latest body 274_rehearsal_shape.sql:265-271; called by
   switchboard_queue_run_request and switchboard_correct_run_request, which stay as they are): refuse rehearsal when
   operation.kind is insert or upsert, on any page; "Add rehearsal" only when the kind is update, delete or logic.
2. runContract.js requestProblems (1580-1586): the same two changes, in the same words. rehearsalShapeProblems (1621)
   and the rehearsal view (1707, null without a block) are unchanged.
3. The data operation's copy (270 queue, line 1205) compares the two with nulls stripped, so none against none
   passes: no change.
4. Runner, switchboard-runner/core.ts:1154: reads req.rehearsal.test_records, defaulting to []: no change, no deploy.
   275's record_kept_test_records takes the operation's object without test_records: no change.
5. mcp: index.ts:3672, the queue tool's REHEARSAL text, says the block is needed on any pre-check with
   rehearse_operation: reword. switchboard-runs.ts imports requestProblems, so it ships in the same mcp deploy.
6. Sims: dataop-insert and dataop-upsert (simulation.js:745-767) take the update frame's REHEARSAL (213): drop it.

Proposed words: "Leave rehearsal out: an insert or an upsert carries no rehearsal block." (the hub may reword).
Open for the hub: multi (sims 788 and 844 are all inserts; proposal: no block, as insert); a correction of an insert
or upsert follows the same rule (proposal: yes).

Files: migration supabase/migrations/277_insert_no_rehearsal.sql (built as
_pending_sb3_runpages-w4p_insert_no_rehearsal.sql; number-migration at the database step, expected 277); test
supabase/tests/sb3_runpages-w4p/11_insert_no_rehearsal_test.sql. Guard: switchboard_run_request_shape_problem is not
md5-guarded today (275 and 276 guard other functions); 277 adds a guard on 274's body, TO-BE-MEASURED at the
database step. Deploys: mcp only, after 277 is applied.

## s28b (sb3_runpages-w4p-s28b-m4ze): 276 numbered and queued, with tests 10 and 7 (hub m90)

- Drift: none (origin/main 54329ce is in HEAD; nothing since 275 touches switchboard_run_preview).
- Claimed db:fn:switchboard_run_preview, db:deploy; number-migration gave 276 (db:migration:276).
- 276_delete_left.sql = the _pending_ file with 276 and the md5 cc0ad137d0f1ae4fec239f5fbb6f3e07; _pending_ deleted;
  test 10's line 2 names 276. The hub confirmed: a keep_test_records pre-check that stops records "kept".
- Queued in run order: 276 7b673c21-84e3-424d-aba3-67056008db89; test 10 fd6cbb86-e597-4027-b335-32fd00455ab1;
  test 7 a81c1260-d3be-4551-a985-1ecee4fc42f8. No function deploy.

## s28 (sb3_runpages-w4p-s28-g6tc): fix 3 built (hub m89): the delete page says kept or left after the stop

- _pending_sb3_runpages-w4p_delete_left.sql: switchboard_run_preview = 273's body plus, on a delete page only,
  request.test_data_sets: the pre-check's sets in the page's test_run_ids, deleted_by null or this page's id, each
  {run_id, object, count, sandbox, position, left_after_stop}; a pre-M2b set gets the pre-check's operation.object.
  md5 guard TO-BE-MEASURED-AT-s28b; grants; smoke check; conformance. Test 10 written.
- runContract.js: deleteStatesView, deleteLeftWording; the opening line, What changes and Selected by say "kept",
  "left after the stop", or for a mix each object's. No sets, or sets and objects that don't match: today's words.
- simulation.js: delete-test-data (kept), delete-test-data-two-objects (left after the stop), delete-test-data-mixed.
- Cold review 12:20:52-12:24:19. Fixed: the pre-M2b object on the server, a fallback when sets and objects
  don't match, no nested brackets, the mixed sim's own run ids. Not fixed: finding 1, a mix never happens with real
  data (keep_test_records never changes; one pre-check per page), so the mix is a defensive path and its sim says so;
  and a keep_test_records pre-check that stops at the rehearsal records "kept", not "left after the stop" (Q50 as
  written): for the hub. Finding 2 (the guard's placeholder) is s28b's md5.

## s27 (sb3_runpages-w4p-s27-v8nt): delete-page wording, 3 of 4 fixes; fix 3 needs data the page lacks

- Fix 1: countSentence names each object with its count, children first ("(2 of Gift__c, then 1 of Account)"); one
  object keeps the label form (another object by its own name).
- Fix 2: simManifest (the sim only) reads and deletes every by_object object; "each object's description" when several.
  A real page shows the helper's manifest: check the switchboard module's delete-page manifest (review finding 1).
- Fix 3 NOT done: the delete page's request has no left_after_stop, and switchboard_run_preview (273) returns only the
  row's own kept_test_records (none on a delete page). Needs either run_preview to return, for a delete page, its
  pre-check's open sets (a migration; recommended: the database knows, nothing from the chat) or a request field (a
  contract change). Out of this step's scope.
- Fix 4: phase state 'fail' ("finished: FAIL", as runEnd words it); the two-object sim's pre-check phase uses it.
  PHASE_STATES is checked nowhere: the chat needs telling (review finding 2).
- Test 9's line 2 names 275_kept_sets.sql.
- Cold review 11:58:18-12:00:51: no bugs in fixes 1, 2, 4; fixed the identity line's singular and three test gaps.

## s26b (sb3_runpages-w4p-s26b-j3rz): M2b deployed

- 275 applied (run bd68094a, CONFORMANT); tests 9 127/127 (15cd8ba4), 8 51/51 (3d12afdd), 2 87/87 (20109fa8),
  7 44/44 (c73d23f1).
- origin/main is in HEAD. Deployed switchboard-runner, then mcp (--no-verify-jwt): both "Deployed Functions."
- Conformance: CONFORMANT, all 123 non-exempt public tables. db: claims still held, for s27's Checkpoint.

## s25b (sb3_runpages-w4p-s25b-h8wn): the review line (hub m80), and the delete-page fixture

- record_switchboard_code_review (switchboard-runs.ts) returns next_step: "Post this line alone in the chat, exactly,
  so the desktop helper sends the diff: review <id, lower case> recorded"; the mcp description says so. Tests added.
- switchboard-runs.test.mjs's DELETE_PAGE carries counts.by_object: 32/32 (31 and the new test). mcp 55/55.

## Timing log

| Step | Start | End | Took |
|---|---|---|---|
| s1 | 14:56:37 | 14:59:48 | 3m 11s |
| s2 (to the report) | 15:07:07 | 15:19:49 | 12m 42s |
| s3 (to the report) | 16:37:01 | 16:38:08 | 1m 07s |
| s3b (to the report) | 19:58:39 | 20:03:24 | 4m 45s |
| s5 (to the report) | 06:44:31 | 06:50:48 | 6m 17s |
| s6 (to the report) | 07:10:41 | 07:47:06 | 36m 25s |
| s7 (to the plan guard stop) | 07:56:03 | 08:23:04 | 27m 01s |
| s7b (to the report) | 12:46:18 | 12:59:36 | 13m 18s |
| s8 (to the report) | 13:15:18 | 13:46:56 | 31m 38s |
| s8b (to the report) | 14:09:45 | 14:20:46 | 11m 01s |
| s9b (to the report) | 14:46:30 | 15:21:19 | 34m 49s |
| s10 (to the report) | 16:10:57 | 16:12:16 | 1m 19s |
| s10b (to the report) | 16:19:05 | 16:33:03 | 13m 58s |
| s10c (to the report) | 16:43:45 | 16:45:05 | 1m 20s |
| s10d (to the report) | 16:49:40 | 16:51:49 | 2m 09s |
| s11 (to the report) | 17:12:03 | 17:15:01 | 2m 58s |
| s11b (to the report) | 17:17:52 | 17:36:59 | 19m 07s |
| s13 (to the report) | 05:28:07 | 05:33:26 | 5m 19s |
| s13b (to the plan guard stop) | 05:35:00 | 05:38:01 | 3m 01s |
| s13c (to the plan guard stop) | 05:43:25 | 05:48:33 | 5m 08s |
| s13d (to the report) | 05:55:27 | 06:02:21 | 6m 54s |
| s14 (to the addendum) | 14:45:56 | 14:50:04 | 4m 08s |
| s15 (to the report) | 12:12:24 | 12:17:04 | 4m 40s |
| s12 (to the plan guard stop) | 12:32:48 | 12:35:00 | 2m 12s |
| s12b (to the progress) | 12:47:46 | 12:52:39 | 4m 53s |
| s12c (to the progress) | 13:04:15 | 13:07:26 | 3m 11s |
| s12d (to the progress) | 13:14:00 | 13:15:48 | 1m 48s |
| s17 (to the report) | 14:58:01 | 15:01:40 | 3m 39s |
| s18 (to the plan guard stop) | 15:08:18 | 15:15:35 | 7m 17s |
| s18b (to the report) | 15:17:37 | 15:43:34 | 25m 57s |
| s18c (to the report) | 15:48:29 | 15:53:12 | 4m 43s |
| s18d (to the report) | 16:00:48 | 16:08:32 | 7m 44s |
| s18e (to the report) | 16:17:35 | 16:22:55 | 5m 20s |
| s19 (to the report) | 16:36:39 | 16:37:55 | 1m 16s |
| s19b (to the report) | 16:50:46 | 16:59:12 | 8m 26s |
| s19c (to the report) | 17:01:53 | 17:03:11 | 1m 18s |
| s20 (to the report) | 17:05:21 | 17:05:50 | 0m 29s |
| s21 (to the report) | 17:11:58 | 17:13:31 | 1m 33s |
| s21b (to the report) | 17:20:55 | 17:40:28 | 19m 33s |
| s22 (to the report) | 07:21:15 | 07:25:56 | 4m 41s |
| s22b (to the report) | 07:28:37 | 07:34:11 | 5m 34s |
| s22c (to the report) | 07:44:05 | 07:44:43 | 0m 38s |
| s24 (to the report) | 10:56:18 | 11:02:14 | 5m 56s |
| s25 (to the report) | 11:08:27 | 11:33:14 | 24m 47s |
| s25b (to the report) | 11:35:21 | 11:36:09 | 0m 48s |
| s26 (to the report) | 11:42:19 | 11:44:16 | 1m 57s |
| s26b (to the report) | 11:53:18 | 11:53:51 | 0m 33s |
| s27 (to the report) | 11:55:59 | 12:02:30 | 6m 31s |
| s28 (to the report) | 12:14:58 | 12:26:14 | 11m 16s |
| s28b (to the report) | 12:32:17 | 12:33:36 | 1m 19s |
| s29 (to the report) | 12:40:09 | 12:42:37 | 2m 28s |
| s29b (to the report) | 12:49:25 | 12:57:42 | 8m 17s |
| s29c (to the report) | 13:04:38 | 13:08:12 | 3m 34s |
| s29d (to the report) | 13:12:36 | 13:13:14 | 0m 38s |
| s30 (to the report) | 13:20:17 | 13:21:14 | 0m 57s |
| s30b (to the report) | 13:26:45 | 13:32:01 | 5m 16s |
| s30c (to the report) | 13:35:49 | 13:37:08 | 1m 19s |
| s30d (to the report) | 13:46:29 | 13:46:49 | 0m 20s |
| s31 (to the report) | 13:51:07 | 13:52:59 | 1m 52s |
| s32 (to the report) | 13:54:05 | 14:00:19 | 6m 14s |
| s33 (to the report) | 14:01:43 | 14:15:00 | 13m 17s |
| s34 (to the report) | 14:18:09 | 14:30:41 | 12m 32s |
| s35 (to the report) | 14:41:36 | 14:41:48 | 0m 12s |
| s36 (to the report) | 14:59:27 | 14:59:48 | 0m 21s |

## Next step's scope

s37 (2.rp2, step 7 of 7): Alex runs gitpush Checkpoint for this worktree with the paths below (the three new tests,
the seven deletions, this progress file). No CLI work.

- create: nothing
- update: nothing
- delete: nothing
- deploy: nothing
- SQL: none
- Estimated run: 0m (Alex's Checkpoint only)
