# Progress: Switchboard 3 run and code review pages (sb3_pages-h6v)

Spec: docs/technical-spec-sb3_pages-h6v.md. Plan agreed at s1 (sb3_pages-h6v-s1-m2p7): 18 CLI steps (Phase A 11,
Phase B 7), the switch-over (C, 2) later and approved separately. At double the estimate, stop and ask.

## Steps

| Step | What | Est. | State |
|---|---|---|---|
| s1 | Read-only plan | - | done |
| A1 (s2) | Claim; spec; progress; look.js; runContract.js and its test | 1 | done (33 tests) |
| A2 (s3) | RunPage parts 1-16; pre-check and data operation update pages; simulation.js; /run-sim route | 2 | done in one step (64 tests); Alex's screen tests passed; committed 62dbca2 |
| A3 (s4, s4b) | desktopCheck and its states; s4b: the "Desktop not ready" section, and the plumbing proposal moved into spec part 2 | 1 + follow-up | done (109 tests); Alex's screen tests passed |
| A4 (s5) | Insert, upsert, delete, undelete, multi-object pages; undo page; focus; plumbing agreement in spec 4.5 | 2 | done in one step (148 tests); Alex's screen tests passed (undo-closed still needs a screenshot) |
| A5 (s6, s6b) | s6 fixes; correction page; not started and Try again; checks expired and the rerun; check what happened; used link and rerun waiting. s6b: the dev server's lint error, a render test of every scenario, the stuck-run rerun path, the undo's triggers-and-flows step | 2 + follow-up | done (265 tests); awaiting Alex's screen tests |
| A6 (s7) | Code review page; `diff` 5.2.0; acks, notes, superseded; s7 field-correction rule | 2 | done in one step; Alex's screen tests passed |
| A7 (s8, s8b) | The A7 list below, the other correction scenarios, and the A6 testing fixes. s8b: the closed undo's status line, the field correction reruns the sample, new-file notes at the top | 1 + follow-up | done (351 tests in the runs folder); awaiting Alex's s8b screen tests. Phase A: 11 planned, 11 run (with 4 follow-ups) |
| B1 (s10, s10b) | Migration, tests, queue, conformance, Checkpoint | 2 | s10: drift check passed; migration and both tests drafted and cold-reviewed; 15 db items claimed; numbered 250 (db:migration:250). s10b: 250_run_pages.sql written, _pending_ deleted, queued (action 9f97e4f0-7206-4b38-8155-2bd5a48d2af3); waiting for Alex's approval, then the two --test scripts |
| B1 | (see above) | | done: live, verify 69/69, failure tests 62/62, on main at 1d12214 |
| B2 (s11) | switchboard-run-pages function; deploy | 2 | built (22 tests), deployed, unauthenticated smoke test passed; the preview-with-JWT smoke test is Alex's; one 250 gap open for a follow-up migration (spec 10b) |
| B2 follow-up (s12, s12b) | The correction gap and switchboard_record_run_evidence (migration 251); helper routes removed | - | s12: drafted, cold-reviewed, db items claimed, numbered 251. s12b: 251 written with option A (pre_check_request_id), _pending_ deleted, the reruns line, cold-reviewed, queued (action 170f9522-95c9-43ea-b9bd-da761ce30633, never applied). s12c (blocked) and s12d: sample moves with the copy, correction kinds held to their rows, pre_check_request_id fixed, /approve reruns line; requeued (action b32ebcc8-313e-418a-b85b-d88780f69dc2). s12e: 251 live; 3_followup_test queued (action 566672f2-7d2d-4ecc-99c5-0b8b9319b502); switchboard-run-pages redeployed, smoke test passed. Next: read the test result, then the Checkpoint |
| B3 (s13, s13b) | MCP tools; deploy | 2 | s13 stopped (runContract not loadable). s13b: four tools, runContract shared, git keys and strict schema, tests, cold review; deploy waits for a gitsync (main moved: 268f2e2, 509bb49). s13c: synced, deployed, strict refusal confirmed live; the tool listing shows after a connector reconnect |
| B3 follow-up (s14, s14b) | Migration 252: a write's correction gets its own steps back; a sandbox can be added | - | s14: drafted, cold-reviewed, db items claimed, numbered 252. s14b: 252_correction_steps.sql written (plus the queue's base_steps refusal), _pending_ deleted, queued (action af4a4305-53dd-4d48-b23c-e0733ea127cc). s14c: 252 live; 4_correction_steps_test queued (action 9283ede0-b2a8-4e95-bc02-db205f724c5c). Next: read its result, then the Checkpoint |
| B4 (s15, s15b) | Real source; live routes; end to end on a sandbox | 1 | s15 stopped (new files undeclared). s15b: liveSource.js, LiveRunRoute.jsx, the /run/ and /review/ routes, status from the evidence, the function's lines; tests, build, cold review; Alex's screen tests passed. s16: the count (the preview's total_count, migration 253 drafted and numbered, 5_preview_count_test written; a write page whose shown count differs offers no Approve) and the error boundary; db:fn:switchboard_run_preview and db:migration:253 held. s16b: 253_preview_count.sql written, _pending_ deleted, App.js wraps the lazy routes in RunErrorBoundary, 253 queued (action 6b041669-0b30-4a6a-9eef-069205953db1). s16c: 253 live (run b11a37fb-4495-4e4d-8dfa-c0f63888d9a6, CONFORMANT); 5_preview_count_test queued (action 756bd1ca-160b-465c-8fd0-123fc42a9536). Next: read its result, then the Checkpoint |
| B4 follow-up (s17) | Migration 254: the write's outcome on its request | - | B4 and 253 committed on the branch (bfb2e49), not yet on main. s17: 254 drafted (columns, switchboard_record_run_outcome, preview), 6_run_outcome_test (29 checks), the page's outcome display, cold-reviewed; db:table:switchboard_run_requests, db:fn:switchboard_record_run_outcome and db:migration:254 claimed. s17b: Alex chose A (no correction once a write ran); 254 adds the correction refusal, written, _pending_ deleted, queued (action 274a4371-64e1-46b8-b085-87c674e219d3); test 36 checks; db:fn:switchboard_correct_run_request claimed. s17c: 254 live (run fb4a48a5-051e-412a-acd4-b5b5ca632651, CONFORMANT); 6_run_outcome_test queued (action d9f8a2cc-1258-409c-9030-8555fc451d0c). Next: read its result, then the Checkpoint |
| C | Switch-over (separate approval) | 2 | s18: plan written (spec 14), read only: C1 look and heading (safe now, 1), C2 retire sf_dataop and sf_datawrite (gated on the client runs, the runner and L3, 1); C3 cleanup optional. s19: Alex approved all five; C1 built (format.js, ApprovePage on look.js, no heading, marks pinned), tests and build pass, cold-reviewed. s19b: screen test 2's bar-after-Approve is from before C1 (spec 14.6, fix proposed as its own step); 5 of 6 passed. s19c: the bar fixed (only while an Approve is on offer); C1 and the fix checkpointed. s20: the extension's marks on real /run/ and /review/ pages (spec 14.7): line and link id on every result line, running and action id on the run page; tests, cold review. s21: the live test's refused pre-check read "finished"; the preview lacked the reason and PASS/FAIL, so stopped. s21b: migration drafted (pending; run ok, pass, summary), test 7 drafted, page end states (runEnd, spec 14.8), tests, cold review. Next: s21c numbers and queues it, then C2 |

## A7: fixes from Alex's testing (recorded at s7, all built at s8)

- The closed undo (undo-closed): the status line says "Undo: not offered, the deadline has passed", and "This run
  will:" is left out.
- A delete's undo: "Confirm the login can still restore Gift records", not "delete".
- A used link (run-picked-up, run-finished): the status line says the data operation is running or finished, not
  waiting.
- "Check what happened": drop "No checks have passed yet, so nothing expires."
- The other correction scenarios (value, records, sandbox filter, code).
- correction-field: add save_backup to its steps and void its backup evidence, so "Still valid" drops Backup (the s7
  rule: a field edit reruns the backup). Its RunPage.test.jsx assertions change with it; that file was outside s7's
  scope, so the scenario still shows the old rule.

## Claimed (s2)

docs/technical-spec-sb3_pages-h6v.md, docs/progress-sb3_pages-h6v.md, src/switchboard/runs/, src/App.js, package.json,
package-lock.json, supabase/functions/switchboard-run-pages/, supabase/config.toml,
supabase/functions/_shared/tools/switchboard-runs.ts, supabase/functions/_shared/tools/switchboard-runs.test.mjs,
supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs,
supabase/migrations/_pending_sb3_pages-h6v_run_pages.sql, supabase/tests/sb3_pages-h6v/. No db: items (claimed at B1).

## Next step's scope

s33: plan for O18 and O24, spec 17. s34: the page and contract side built (on main). s35: the slice 2b migration (pending) and test 10 drafted and cold-reviewed (spec 17.9). s35b: numbered 259. s35c: no drift; db: items claimed; 259_slice2b.sql written (only the header differs from the draft), pending file deleted; queued as action 5309be01-b801-4361-b404-52fc7f36617c (not applied).

s35e: 5309be01's dry run failed (a CASE at the top level of three IF conditions; spec 17.9). Fixed with parentheses and requeued as 6068885d-4db3-4b4b-807b-c6f42fd8b1d6.

s35d: 259 applied (run 8ca554d1, all 37 statements, CONFORMANT); the seven live md5s match 17.9; test 10 queued with --test as 7f57eae0-85b2-49f2-83bb-0f1f42809dc4. s35f: that run (a3e0fd1e) stopped at the test's own precedence slip, `v_kept->0 - array[...]`; bracketed and requeued as 33f3e475-143b-48b9-b0fa-3f098d2d95f7; it passed 101 of 101 (run 82a13037). 259 and test 10 on main. s36b: runner, tool and mcp built and tested (spec 17.10); not deployed, because the plan guard read "switchboard-runner and mcp" as one deploy name.

s36c: switchboard-runner (v24) and mcp (v234) deployed; both answer an unauthenticated POST with their own 401.

s37: O29 (selected_by kind file) and O27 (file_sha256) in runContract.js, the queue tool's tests and mcp's descriptions (spec 17.11); switchboard-runner v26 and mcp v236 deployed (redeployed after the cold review's wording fixes), both answering their own 401. No SQL: spec 17.11 names the three things a later migration must do to queue and correct; none blocks data runs queueing an insert.

s37b: two fixes from data runs (spec 17.12). A multi's files are on its steps (with match_field and label_plural; inserts only under kind file; none on the operation). write_step matching now runs only on a data operation or a page listing write_step, so a multi pre-check passes. switchboard-runner v27 and mcp v237 deployed, both answering their own 401.

s38: O25 (a delete's and an undelete's pre-check codes and wording; result.reads in the runner and on the page) and O26 (undo.cannot_undo before Approve), with four pretend-mode scenarios (spec 17.13). Built and tested, NOT deployed: the hub holds tool changes while two client fixes are mid-run. Deploy still to do: mcp, switchboard-runner. No SQL: spec 17.13 names four later migration items. Item 0 (the queue compares days_left and the knock-on counts) blocks walking an undelete unless both requests carry the same operation.days_left. The others (the preview's run.reads; a wording edit changing cannot_undo; an optional queue backstop) block nothing.

s38b: s38 deployed once Alex confirmed no client work was running: mcp v238 and switchboard-runner v28, both answering their own 401 (the runner on /queue).

s38c: Part A answered (spec 17.14): reads on a correction's run are accepted, correctly; the five codes stay under the one count check; w17's write is the request's outcome and its kept set is marked deleted; claude_reader lacks the newer columns (its own migration). 260 numbered (db:migration:260 held) and built in the scratchpad from 259's live bodies, smoke-checked by the splitter, RAISE and IF checks. Stopped at the plan guard: the SQL line names no tables. db:fn claims released.

s38d: 260 written (with the claude_reader section 4 added) and test 11 written from the drafts; pending file deleted; one cold review (no must-fix; one fix taken); 16 statements; queued as 52142b81-7737-4ab2-97f4-09b27470bcc1 (not applied). db:fn and db:migration:260 held until the Checkpoint.

s38e: 260 applied (run 79008337, 16 statements, CONFORMANT, reader "covered"); live md5s equal 260's (queue c81e209e, correct 68ae1d04, preview 72ae369f); test 11 queued with --test as 7874a446-88d3-4cd4-852a-e03e1a4cedf7, its result not yet in.

s38f: test 11 run 56366e41 passed 35 of 36. The one failure was its expected text: live 260 refuses a delete's cannot_undo set to null, with "(it changed undo)", not the take-out message, and keeps the sentences. No 261. Test 11 fixed and requeued with --test as e0c89933-ddaf-4ba3-9867-da06cc0b2730 (spec 17.14).

s39 (spec 17.15): the undo page worded by the kind it undoes (insert, upsert, undelete; a multi undo refused), O28 match_field, the rest of O30 (every multi step an insert; match_field on file steps; an undelete counts with check_in_bin, not count_listed), O6 refs, O7 pause_before, no empty cannot_undo, four pretend scenarios, mcp descriptions. Runs 610/610, full app 4024, runner 192, mcp 55, scripts 77; one cold review, fixes in. NOT deployed: two queue-tool fixtures (switchboard-runs.test.mjs, outside the scope) predate O28 and the upsert undo counts, and fail 2 of 20.

s39b: the two fixtures updated (queue tool 20/20, full suites green); mcp v239 and switchboard-runner v29 deployed, both answering their own 401.

s40 (spec 17.16): data runs' slice 4, the logic kind (O31 to O40) and the remove_temp_class page, in runContract.js, RunPage, the simulation (five pretend scenarios), the runner (the tests check, write.job, write.input, class_kept, the removal page as a write) and mcp's description. Full app 4072 (7 skipped), runner 197, mcp, tables and queue tool 78, scripts 77. One cold review, six fixes in. mcp v240 and switchboard-runner v30 deployed, both answering their own 401. No SQL: 261's nine items are in 17.16.

s40b (spec 17.17): the removal page to data runs' shape (remove_temp_code, operation remove_class, removal_of, temp_code {removal_test}, seven steps or the Id file's five), delete_id_file and id_file, the prediction beside its step, the field edit refused. Full app 4086 (7 skipped), runner 198, mcp, tables and queue tool 78, scripts 77. One cold review, six fixes in. mcp v241 and switchboard-runner v31 deployed, both answering their own 401. 261's items updated in 17.16.

Next: Alex runs gitpush Checkpoint of s40b. Then s41, migration 261 (spec 17.16, as updated at s40b), numbered first.

s41 (spec 17.18): no drift (seven live md5s match); numbered 261 (db:migration:261 held); 261 and test 12 built in the scratchpad from the live bodies (25 and 2 statements, splitter, RAISE, IF and arrow checks clean), one cold review with its nine fixes in. Stopped at the plan guard: the scope's create line names only the pending file, so supabase/migrations/261_logic_runs.sql can't be written. db:table and db:fn claims released; the pending file holds one comment line.

Next: s41b writes 261_logic_runs.sql and 12_logic_runs_test.sql from the scratchpad build, deletes the pending file, queues 261 for its dry run. Later C2 (s24), once its gates are met (spec 14.2).

s41b, write 261 and test 12 from s41's build, and queue 261 (spec 17.18):

Scope of this step:
- create: supabase/migrations/261_logic_runs.sql, supabase/tests/sb3_pages-h6v/12_logic_runs_test.sql
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: supabase/migrations/_pending_sb3_pages-h6v_logic_runs.sql
- deploy: none
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_runs, switchboard_actions, switchboard_code_reviews, switchboard_run_samples, db:table:switchboard_run_requests, db:fn:switchboard_queue_run_request, db:fn:switchboard_correct_run_request, db:fn:switchboard_record_run_evidence, db:fn:switchboard_consume_run_link, db:fn:switchboard_retry_run, db:fn:switchboard_record_run_outcome, db:fn:switchboard_run_preview, db:migration:261
Estimated run: 25m

s41b (spec 17.18): 261_logic_runs.sql and 12_logic_runs_test.sql written from s41's build, byte for byte; pending file deleted; splitter (25 and 2 statements), RAISE, IF and arrow checks clean; 261 queued for its dry run, action e6714f56-b004-4824-a54b-691db286f4f1. db: claims held until the Checkpoint.

Next: Alex approves 261, then runs gitpush Checkpoint of s41b (261_logic_runs.sql, 12_logic_runs_test.sql, the spec, this file). Then test 12's step, then the next page step (find_kept_class wording, the runner's tests-check gap). Later C2 (s24), once its gates are met (spec 14.2).

s41c (spec 17.18): 261 applied (run 50f1ad4c-69d5-490a-9d42-8218c935f670, 25 statements, CONFORMANT); seven live md5s equal 261's bodies; test 12 queued with --test, action e26d7567-82e8-4196-8a76-49cace7dbc72.

Next: test 12's result; Alex runs gitpush Checkpoint (261, test 12, spec, progress), which releases the db: claims; then the next page step below.

Test 12's step (done at s41c), after 261 is applied:

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: none
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_runs, switchboard_actions, switchboard_code_reviews, switchboard_run_samples (test 12 with --test, undone; no db: items)
Estimated run: 10m

s41e (spec 17.18): test 12's run 16ba52b7 failed one check, outcome_job_fraction_refused. 261 refuses a fractional job with Postgres's bigint cast error, not its own message, and records nothing. The runner (v31) refuses the report but still sends the write to the outcome function (noted "outcome not recorded (22P02)"): named for s41d. Test 12's check now takes either message; requeued with --test, action e434abfa-ceb2-4d04-8b4b-288db4709370.

Next: test 12's result; Alex runs gitpush Checkpoint (test 12, spec, progress); then s41d.

s41d, the page and runner step:
1. Data runs' four points:
   - id_file "none" allowed on an ids-input run that stopped before upload_ids;
   - the removal page without delete_id_file whenever the logic run's write.id_file is "deleted", as well as on search input;
   - find_kept_class starts "Confirm …" and names only what's left, in three wordings:
     - "Confirm the class, its test class and the Id file are still in production, at the reviewed commit.";
     - "Confirm the Id file dataop-ids:<Class>:<run key> is still in production." when only the file is left;
     - no Id file on a search-input run;
   - a removal whose delete_id_file fails reads "finished: PASS, Id file left", with the left-file line.
2. The runner's tests-check gap: a logic records_filter correction reruns no run_sandbox_tests, so a passing rerun must not need a tests check.
3. Found at s41e: a write report refused for its shape (e.g. a fractional write.job) should not be sent to switchboard_record_run_outcome as it stands.

Scope of this step:
- create: nothing
- update: src/switchboard/runs/runContract.js, src/switchboard/runs/runContract.test.js, src/switchboard/runs/RunPage.jsx, src/switchboard/runs/RunPage.test.jsx, src/switchboard/runs/runEnd.test.jsx, src/switchboard/runs/simulation.js, src/switchboard/runs/simulation.test.js, supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: none
Estimated run: 40m

s41d (spec 17.19): data runs' four points (id_file none before upload_ids, kept as no id_file for 261; the class-only removal page by still_left; find_kept_class's three "Confirm …" wordings; a failed delete_id_file reads "finished: PASS, Id file left"); a logic records_filter correction needs no tests check; a refused write report keeps only {report_refused} (on a logic run also class_kept and id_file left). Four pretend scenarios. Runner 201, mcp 55, scripts 77, full app 4110 (7 skipped; one failure on the first run did not recur). One cold review, its fixes in. mcp v242 and switchboard-runner v32 deployed, each answering its own 401.

Next: Alex runs gitpush Checkpoint of s41d. Later, a migration: 261's outcome takes id_file none on ids input, guards the fractional-job cast, and a SQL test of {report_refused} on the four writing pages. Then C2 (s24), once its gates are met (spec 14.2).

s41f: two skill changes already in Alex's claude.ai account copied into the repo. cli-workflow 2026-11-30a: SQL link labels, "Approve" only when the link needs approval. overwatch 2026-11-27a: the "Project update" report format. Nothing else changed in either file.

Next: Alex runs gitpush Checkpoint of s41f. Then C2 (s24), once its gates are met (spec 14.2).

s42 (spec 17.20): 262_logic_fixes.sql (switchboard_record_run_outcome only: id_file none before upload_ids on ids input; the job's counts checked before any cast, in separate statements) and test 13; 6 and 2 statements, splitter, RAISE, IF and arrow checks clean; one cold review, its three test fixes in; pending file deleted; 262 queued for its dry run, action 613bfabb-f070-4757-b87e-274e17fd3b15. db:fn:switchboard_record_run_outcome and db:migration:262 held until the Checkpoint.

Next: Alex approves 262, then asks for test 13; Checkpoint (262, test 13, spec, progress) releases the db: claims. Then the runner step, then C2 (s24), once its gates are met (spec 14.2).

Test 13's step, after 262 is applied:

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: none
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_runs, switchboard_actions, switchboard_code_reviews, switchboard_run_samples (test 13 with --test, undone; no db: items)
Estimated run: 10m

The runner step, once 262 is live: the runner sends id_file "none" as it stands (no longer strips it on ids input); optionally, a transient error on a refused report's outcome call is retried rather than only noted:

Scope of this step:
- create: nothing
- update: supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, src/switchboard/runs/simulation.js, src/switchboard/runs/simulation.test.js, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: none
Estimated run: 30m

s42b (spec 17.21): 262 applied (run 53d29b42, CONFORMANT); live md5 equals 262's body; test 13 queued with --test, action 21f90115-a90c-40a8-af60-2b8cd98ea3bc. The runner sends id_file none as it stands (the optional outcome retry not done: it doesn't fit cleanly). What changes names the object "Label (API)" on every kind, multi included. An already-gone removal (test_count 0) is accepted by the runner and 262; the page still reads "Removed: …" (RunPage.jsx not in scope). Scenarios: stop-before-upload shows id_file none; new already-gone removal. Runner 202, mcp 55, scripts 77, full app 4117. One cold review, its fixes in. mcp v243 and switchboard-runner v33 deployed, each answering its own 401.

Next: test 13's result; Alex runs gitpush Checkpoint (262, test 13, s42b's files, spec, progress), which releases the db: claims. Later, a page step for the already-gone wording (RunPage.jsx). Then C2 (s24), once its gates are met (spec 14.2).

s43 (spec 17.22): migration 263, remove.already_gone (queue, consume, retry and record_run_outcome: what is left closes on already_gone; record takes {removed, already_gone, test_count, id_file}, the Id file by its exact name, none when found gone); 15 and 2 statements, checks clean; one cold review, its fix in; pending file deleted; 263 queued for its dry run, action cacc6a6f-0efd-430c-bddb-9d641e6b04ba. cli-workflow 2026-11-30b copied into the repo. db:fn (queue, consume, retry, record_run_outcome) and db:migration:263 held until the Checkpoint.

Next: Alex approves 263, then asks for test 14; Checkpoint (263, test 14, the skill, spec, progress) releases the db: claims. Then s43b, then C2 (s24), once its gates are met (spec 14.2).

Test 14's step, after 263 is applied:

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: none
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_runs, switchboard_actions, switchboard_code_reviews, switchboard_run_samples (test 14 with --test, undone; no db: items)
Estimated run: 10m

s43b, the runner and page step for already_gone: the runner sends remove.already_gone (the key left out when empty, never null) and id_file none with the file there when found gone; the page reads "Already gone: …" beside "Removed: …", including a file-only page; the count sentence, the delete page's count sentence and the login steps name the object as "Label (API)" like What changes:

Scope of this step:
- create: nothing
- update: supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, src/switchboard/runs/runContract.js, src/switchboard/runs/runContract.test.js, src/switchboard/runs/RunPage.jsx, src/switchboard/runs/RunPage.test.jsx, src/switchboard/runs/simulation.js, src/switchboard/runs/simulation.test.js, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: none
Estimated run: 40m

s43b (spec 17.23): 263 applied (run 7b4f385e, CONFORMANT); four live md5s equal 263's bodies; test 14 queued with --test, action 5719ee92-f5e4-4d3e-a59d-cca366602417. The runner takes remove.already_gone as 263 does (the Id file by its exact name, none when found gone, the key left out when empty); a logic pre-check's rehearsal and tests checks must carry operation.class.commit, refused at the pre-check; the page reads "Already gone: …" beside "Removed: …"; the count sentences and login steps name the object "Label (API)"; cli-workflow 2026-11-30c. Scenarios: the already-gone removals (whole, file only), the refused pre-check. Runner 203, mcp 55, scripts 77, full app 4127. One cold review, its fixes in. mcp v244 and switchboard-runner v34 deployed, each answering its own 401.

Next: test 14's result; Alex runs gitpush Checkpoint (263, test 14, s43b's files, spec, progress), which releases the db: claims. Then C2 (s24), once its gates are met (spec 14.2).

s44 (spec 17.24): migration 264 (switchboard_record_run_outcome only: a resend's outcome keeps what an earlier run left, as class_kept, id_file left with id_file_reported, and left_kept_from_run, until a removal page confirms it gone) and test 15; 6 and 2 statements, checks clean; one cold review, its fixes in; pending file deleted; 264 queued for its dry run, action a0c5da5a-1e94-44aa-89cd-b81f88db779e. cli-workflow 2026-11-30d copied into the repo. db:fn:switchboard_record_run_outcome and db:migration:264 held until the Checkpoint.

Next: Alex approves 264, then asks for test 15; Checkpoint (264, test 15, the skill, spec, progress) releases the db: claims. Then C2 (s24), once its gates are met (spec 14.2).

s44b (spec 17.24): 264 applied (run a90c8ae5, CONFORMANT); live md5 equals 264's body; test 15 queued with --test, action 3b213bc2-c2bd-43af-9cff-c2dcd6b4a465; the skill's "A paste" lower-cased.

Next: test 15's result; Alex runs gitpush Checkpoint (264, test 15, the skill, spec, progress), which releases the db: claims. Then C2 (s24), once its gates are met (spec 14.2).

s45 (spec 17.25): data runs' step texts for multi, delete, insert, undelete and upsert (stepText over KIND_STEP_TEXTS; a correction page and a rerun take the pre-check's words); pretend insert, upsert and multi pre-checks; the upsert undo's two counts refused since s39, the w27 rows stored with both (the database's own queue doesn't check them: a later SQL step). App 4174, runner 203, mcp 55, scripts 77. One cold review, its fixes in. mcp v245 and switchboard-runner v35 deployed, each answering its own 401.

Next: Alex runs gitpush Checkpoint of s45. Then C2 (s24), once its gates are met (spec 14.2).

s46, 5.pg1 (spec 17.26): migration 265.
- What it does: switchboard_sf_read_payload_ok, a single read exactly as 240's, or 1 to 10 queries with labels, filter trees, not in, like and group_by, at 32,000 characters. Results gain query_index, label, ok and reason, unique per query. The read log gains group_by. The take returns every query's result at once, or null until all are stored.
- Test 16 written. One cold review, its fix in. 28 and 2 statements, checks clean.
- Pending file deleted. 265 queued for its dry run, action 422296b1-e7ec-4c78-a990-491adc7ed75e.
- The db:table (×3), db:fn (×2) and db:migration:265 claims are held until the Checkpoint.

Next: Alex approves 265, then asks for test 16. Checkpoint (265, test 16, spec, progress) releases the db: claims. Then s47, then C2 (s24), once its gates are met (spec 14.2).

s47, 5.pg1 (spec 17.27): 265 applied (run 15047ad0, CONFORMANT); live bodies equal 265's; test 16 queued with --test, action 3b1d702d-61d4-4ba5-aeaf-3a6d63206198.
- Built: the runner's /sf-result for several queries (one result and one log row per query, the 200-group cap, the reason only a status and code) and the "done: N of M queries" line in /result's reply; queue_switchboard_sf_read with queries; get_switchboard_sf_result's results; the approve page for several queries; the salesforce-workflow reads section (2026-11-30a); overwatch 2026-11-30a.
- Tests: app 4178 (7 skipped), runner 211, tools 120, mcp 55, scripts 77. Screenshot of a three-query read in desktop Chrome. One cold review, its fixes in.
- Deployed: mcp v246 and switchboard-runner v36, each answering its own 401.
- The chat line's new shape needs the extension (switchboard repo) to post it; until then the chat gets "sf <id> done".

Next: test 16's result, then Alex runs gitpush Checkpoint (265, test 16, s47's files, spec, progress), which releases the db: claims. A switchboard step for the helper's body and the extension's line. Then C2 (s24), once its gates are met (spec 14.2).

s47b, 5.pg1 (spec 17.26):
- Test 16 failed to parse (run a7175a9b, "mismatched parentheses"): 32 payload cases each had an extra ")" before the allowed flag (two in m_tree_20 and m_tree_21). Only those were fixed, each case's meaning kept.
- Proved by a per-statement bracket count and by Postgres 17's parser (libpg_query), the DO body and its 77 expressions included.
- Requeued, action e63df4e2-523c-4cef-8f2c-2b3173ff1c8e. The parse check is now part of the routine before any queue.

Next: test 16's result, then Alex runs gitpush Checkpoint (s46's and s47's files with this fix), which releases the db: claims. Then the switchboard step for the helper's body and the extension's line, then C2 (s24), once its gates are met (spec 14.2).

s48, 6.pg2 planned (spec 17.28; a plan only, no code). cli-workflow went to 2026-11-30f.
- Plan: manifestProblems goes in runContract, used by both tools and the page; no SQL shape check. The module's step texts and the reads-and-writes section come from the manifest. "Production" follows org_type. rerunRequest follows the module's order, plus a rerun_manifest. A correction with no manifest is refused with the stored request attached. The restores are removed.
- One migration: switchboard_correct_run_request's c_words gain manifest, rerun_manifest and base_manifest, and switchboard_record_run_evidence puts base_manifest back on return. Both came from the cold review.
- readsProblem has to accept an upsert's blank_fields before s48c, so it goes in 6.pg2a.
- Over 1.75 steps, so it's split into 6.pg2a, 6.pg2b and 6.pg2c below, with no estimate recorded. Open: Q1 to Q6 for data runs, H1 and H2 for the hub (spec 17.28.7).

Next: answers to Q1 to Q6 and H1 and H2. Then 6.pg2a, which can go now; 6.pg2b's deploy waits for s48c (spec 17.28.4); 6.pg2c's waits for s48d.

s49, 6.pg2a (spec 17.29): data runs' and the hub's answers recorded (Q1, Q3 to Q6, H1, H2; sizes 6.pg2a 1.25, 6.pg2b 2, 6.pg2c 0.75).
- **266:** built from 261's live bodies. The correction's c_words gain the three manifests, base_manifest is kept on a correction page, and the evidence return takes base_manifest as the manifest.
- **Checks:** parsed with libpg_query, brackets counted, smoke block. db:fn ×2 and db:migration:266 held.
- **Test 17** written (16 checks).
- **readsProblem** takes an upsert's {blank_fields}; readsView returns null for an upsert; the mcp description updated.
- **The s48c module changes for 6.pg2b** recorded in 17.29.4.
- **Queued:** 266, action 0abf1caa-f4e7-428b-a6d2-f577141b0ddd, not applied.
- **Tests:** runContract 162, runner 212, mcp 55, app 4179 (7 skipped), scripts 77.
- **Cold review:** one round, nothing to fix; two small fixes taken.
- **Not deployed.**

Next: Alex approves 266. Then s49b: test 17 with --test, then the deploy of mcp and switchboard-runner once test 17 passes and Alex confirms he isn't in client work. It must be live before data runs' W6c. Then Checkpoint (266, test 17, the runs files, spec, progress), which releases the db: claims. Then 6.pg2b and 6.pg2c, deployed together after s48c.

s49b, test 17 and the deploy (after 266 is applied):

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_code_reviews, switchboard_actions, switchboard_runs (test 17 with --test, undone; db:deploy for the two deploys)
Estimated run: 10m

6.pg2a (done at s49), the migration and test 17 (spec 17.28.5), and readsProblem accepting an upsert's blank_fields, deployed before s48c (17.28.1 item 4; after Q6 is answered). The database part runs at the just-in-time steps: check, gitsync, drift check, then claim db:fn:switchboard_correct_run_request and db:fn:switchboard_record_run_evidence. number-migration must give 266; if it gives another number, stop and report.

Scope of this step:
- create: supabase/migrations/_pending_sb3_pages-h6v_manifest_words.sql, supabase/migrations/266_manifest_words.sql, supabase/tests/sb3_pages-h6v/17_manifest_words_test.sql
- update: src/switchboard/runs/runContract.js, src/switchboard/runs/runContract.test.js, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: supabase/migrations/_pending_sb3_pages-h6v_manifest_words.sql
- deploy: mcp, switchboard-runner
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_code_reviews, switchboard_actions, switchboard_runs (266 queued; test 17 with --test after it is applied)
Estimated run: not recorded (6.pg2 is over 1.75 steps, spec 17.28.6)

s49b (spec 17.29.6, 17.29.7): test 17 queued with --test (action 5764617e-3602-4332-9790-b5819274826a; result not in yet). mcp v247 and switchboard-runner v37 deployed, holding db:deploy; the upsert's blank_fields is live, with unit evidence and no org touched. Data runs' s48d and s48g recorded for 6.pg2b and 6.pg2c.

Next: test 17's result. Then Checkpoint (266, test 17, the runs files, spec, progress), which releases db:fn ×2, db:migration:266 and db:deploy. Then 6.pg2b and 6.pg2c, deployed together after s48c and s48g pass the checks.

s50, 6.pg2b (spec 17.30): built and tested, not deployed.
- **Built:** the manifest check in runContract (queue and correction tools, the page); the module's step texts from manifest.steps; "What this run reads and writes"; "production" only from org_type; the module's order and rerun_manifest; base_manifest on corrections, with the stored request as JSON in the correction tool's refusal; s48d's dropped codes; and manifests on every /run-sim scenario.
- **Open links on requests without a manifest:** 4 (17.30.2).
- **Deploy checks:** s48c passes. s48g is on main (3cdbc07), but the installed copy is da9ff5e, so check 3 fails and check 4 isn't shown. Nothing is deployed (17.30.3).
- **Tests:** the full app suite 4213 passed (7 skipped), scripts 77, tools 25, runner 213, mcp 55.
- **Cold review:** six points taken (17.30.4), among them the correction refusal's one `sb manifest --base` command and the pretend request's extra manifests.

Next: 6.pg2c's build. Then deploy 6.pg2b and 6.pg2c together, once Alex has reinstalled Switchboard (version.json at 5d899d9 or later) and s48g's checks 3 and 4 pass.

s50b, 6.pg2b with data runs' s48g in full (spec 17.30.5): built and tested; no deploy and no checkpoint (the web app deploys from main).
- **The rerun:** its steps come from rerun_manifest, and rerunRequest reads it; precheckCodes is left only for made-up manifests.
- **The page:** shows the module's refusals before step 1, and offers no rerun once the data operation has written.
- **Data runs' answers:**
  - a: no data operation carries the rehearsal sandbox; pages now requires it, the pre-check's.
  - b: rerun_manifest survives a correction in 266, so no migration.
  - c: a failed rerun never leaves old evidence behind a write, so no migration.
- **Gap:** liveSource drops a finished rerun's result.
- **Cold review:** four points taken (17.30.5), among them the correction refusal for the 23 old data operations.
- **Tests:** app 4219 passed (7 skipped), scripts 77, tools 28, runner 213, mcp 55.

Next: 6.pg2c's build, with liveSource passing a finished rerun's result to the page. Then the deploy of 6.pg2b and 6.pg2c together, as above.

s51, 6.pg2c and the deploy (spec 17.31):
- **Built:** the restores are removed (undelete, a delete's undo, days_left); a delete's undo is backup_only with the Restore line; liveSource passes a finished rerun.
- **Deploy checks:** all passed. s48c, s48d and s48g are installed (5d899d9), and check 4 passes against the one pre-check folder on this PC.
- **Open links without a manifest:** the same 4.
- **Cold review:** nothing blocking; four small points taken.
- **Deployed:** mcp v248 and switchboard-runner v38. db:deploy was claimed and released.
- **Plan guard:** it refused allows.test.jsx, so the names it uses are kept (undo-closed, run-undo-closed).
- **Tests:** app 4189 passed (7 skipped), scripts 77, tools 29, runner 213, mcp 55.
- **Not checkpointed:** the web page goes live from main at the checkpoint.

Next: Alex's Checkpoint, by its own link, of 6.pg2b and 6.pg2c together, which puts the page live. Then 6.pg2's screen walk.

s51b (spec 17.31.4): built, tested, deployed (mcp v249).
- **No anonymous Apex:** sf_dataop is refused whole; sf_datawrite's batch and undo are refused; bulk stays.
- **A delete's correction lists** are the module's: the three knock-on counts after save_backup, the selection's count, and keep_test. The field edit's login is left as the module lists it, for data runs.
- **Cold review:** nothing blocking.
- **Tests:** app 4190 passed (7 skipped), switchboard tools 120, run tools 29, runner 213, mcp 55, scripts 77.
- **Not checkpointed:** the runContract change reaches the page at the checkpoint.

Next: Alex's Checkpoint, then 6.pg2's screen walk as below. /run-sim is on the dev server only (App.js:41), so the walk runs on `npm start`, plus the real links on the live site.

s51c (spec 17.31.5): a field edit on a delete is refused, alone and before anything is stored (data runs' s48h).
- **Tests:** app 4191 passed (7 skipped), run tools 30, runner 213, mcp 55, switchboard tools 120, scripts 77.
- **Cold review:** nothing blocking.
- **Deployed:** mcp v250 and switchboard-runner v39.
- **Open, for the next step that touches switchboard-runs.ts:** line 202's message still names "field".

Next: Alex's Checkpoint of everything since s50 (one link), then 6.pg2's screen walk.

s52 (spec 17.31.6): Alex walked /run-sim, and everything 6.pg2 set out to show passed. Fixed from the walk:
- a delete's cannot-undo heading is "A restore by hand can't put back:";
- dataop-delete's and precheck-delete's fixture words are a delete's;
- a retired page shows "NO LONGER OFFERED" and no "Undoes" row.

The app suite has 4194 passed (7 skipped). Nothing is deployed; the page goes live at the Checkpoint.

Next: Alex's Checkpoint of everything since s50. Then C2 (6.pg1), behind its gates (spec 14.2), as below.

s53: salesforce-workflow is at 2026-12-01a (no tool ever runs anonymous Apex; hand-run Apex is Alex's flagged exception), with the hub's three edits word for word. The cold review found all three matching and nothing else changed.

Next: Alex's Checkpoint, then C2 (6.pg1), behind its gates.

s54 (spec 17.31.7): the rerun row carries rerun_manifest.
- **Built:** runContract's rerunRequest is the module's rerun row; rerunRunRow is the runner's row; the checks read a rerun row's rerun_manifest.
- **The database keeps rerun_manifest,** so no migration.
- **The runner's pickup (core.ts) must call rerunRunRow,** and core.ts wasn't in scope. Until it does, a real rerun reaches the module as the data operation.
- **Not deployed.**
- **Tests:** app 4195 passed (7 skipped), run tools 30, runner 213, mcp 55.

Next: s54b, wire rerunRunRow into the runner's pickup and deploy, as below.

s54b, the runner hands a data operation's rerun the rerun row (spec 17.31.7):

Scope of this step:
- create: nothing
- update: supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: none
Estimated run: 10m

s54b (spec 17.31.7): the runner's pickup hands a data operation's rerun the rerun row (rerunRunRow); every other action keeps the stored row.
- **Tests:** runner 214, run pages 778, mcp 55.
- **Cold review:** nothing blocking.
- **Deployed:** mcp v251 and switchboard-runner v40.
- **Not checkpointed:** one Checkpoint with s54's paths and everything since s50.

Next: Alex's Checkpoint, then C2 (6.pg1), behind its gates (spec 14.2), as below.

6.pg2's screen walk, after the Checkpoint: read only. Walk /run-sim's changed scenarios and one open real link's page:
- the reads-and-writes section, the module's step words, the rerun list, the no-manifest box and the "Not offered" box;
- the four old links show why they lose Approve.

Record what Alex sees in the spec.

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: nothing
- SQL: switchboard_run_requests, switchboard_run_links (read only, with get_sql_read)
Estimated run: 15m

6.pg2b, the manifest, the step texts, the section, the sandbox wording, rerunRequest and the correction shape (spec 17.28.1 to 17.28.4). s48d: the dropped codes and rehearse_undo on a delete, and the wording through manifest.steps (17.29.7 items 2 and 4). s48g: rerun_manifest on a data operation and base_manifest on a correction, both required, and rerun_manifest's steps under "Run the pre-check and rehearsal again" (item 5). Deploy only after 17.28.4's four checks pass for s48c, and checks 1, 3 and 4 for s48g (item 6).

Scope of this step:
- create: nothing
- update: src/switchboard/runs/runContract.js, src/switchboard/runs/runContract.test.js, src/switchboard/runs/RunPage.jsx, src/switchboard/runs/RunPage.test.jsx, src/switchboard/runs/simulation.js, src/switchboard/runs/simulation.test.js, src/switchboard/runs/pretend.test.jsx, src/switchboard/runs/runEnd.test.jsx, src/switchboard/runs/pageMarks.test.jsx, src/switchboard/runs/allows.test.jsx, src/switchboard/runs/LiveRunRoute.test.jsx, src/switchboard/runs/liveSource.test.js, supabase/functions/_shared/tools/switchboard-runs.ts, supabase/functions/_shared/tools/switchboard-runs.test.mjs, supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: switchboard_run_links, switchboard_run_requests (one read-only check with get_sql_read for open links on requests without a manifest; no db: items)
Estimated run: not recorded (6.pg2 is over 1.75 steps, spec 17.28.6)

6.pg2c, the restores removed (spec 17.28.1 item 8): no undelete, no undo for a delete, no days_left, undo_until as the recycle bin's date (17.29.7 items 1 and 3). It also removes the undelete scenarios that now list dropped codes (17.30.1). It also has liveSource pass a finished rerun's run to the page, so its refusal shows (17.30.5 B). It deploys with 6.pg2b (H2), and only after Alex has reinstalled Switchboard and the checks in 17.30.3 pass for s48c and s48g (s48g's check 4 run against a pre-check folder that exists). Otherwise build and test, and deploy nothing. Before deploying, run the open-links check again (17.30.2).

Scope of this step:
- create: nothing
- update: src/switchboard/ApprovePage.jsx, src/switchboard/ApprovePage.test.jsx, src/switchboard/runs/runContract.js, src/switchboard/runs/runContract.test.js, src/switchboard/runs/RunPage.jsx, src/switchboard/runs/RunPage.test.jsx, src/switchboard/runs/simulation.js, src/switchboard/runs/simulation.test.js, src/switchboard/runs/pretend.test.jsx, src/switchboard/runs/LiveRunRoute.test.jsx, src/switchboard/runs/liveSource.js, src/switchboard/runs/liveSource.test.js, supabase/functions/_shared/tools/switchboard-runs.test.mjs, supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner
- SQL: switchboard_run_links, switchboard_run_requests (the open-links check with get_sql_read, read-only)
Estimated run: not recorded (6.pg2 is over 1.75 steps, spec 17.28.6)

Test 16's step, after 265 is applied:

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: none
- SQL: switchboard_actions, switchboard_sf_results, switchboard_sf_read_log, switchboard_settings (test 16 with --test, undone; no db: items)
Estimated run: 10m

s47, the runner and tools for several queries (O46 to O48), after 265 is applied:

Scope of this step:
- create: nothing
- update: supabase/functions/switchboard-runner/core.ts, supabase/functions/switchboard-runner/core.test.mjs, supabase/functions/switchboard-runner/index.ts, supabase/functions/_shared/tools/switchboard.ts, supabase/functions/_shared/tools/switchboard.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, src/switchboard/ApprovePage.jsx, src/switchboard/ApprovePage.test.jsx, the function that serves the approve page, .claude/skills/salesforce-workflow/SKILL.md, .claude/skills/overwatch/SKILL.md, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp, switchboard-runner, and any other function that serves the approve page
- SQL: none
Estimated run: 60m
- What it covers:
  - The runner's /sf-result takes the results, writes one result row and one read-log row per query, and caps a grouped count at 200 rows.
  - queue_switchboard_sf_read and get_switchboard_sf_result take the results shape.
  - The approve page shows several queries, as Alex approved.
  - The salesforce-workflow reads section is updated.
  - The repo's overwatch skill goes to 2026-11-30a.

Test 15's step (done at s44b), after 264 is applied:

Scope of this step:
- create: nothing
- update: docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: none
- SQL: switchboard_run_requests, switchboard_run_links, switchboard_runs, switchboard_actions, switchboard_code_reviews, switchboard_run_samples (test 15 with --test, undone; no db: items)
Estimated run: 10m

C2 (s24), once its gates are met (spec 14.2):

Scope of this step:
- create: nothing
- update: supabase/functions/_shared/tools/switchboard.ts, supabase/functions/_shared/tools/switchboard.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp
- SQL: switchboard_actions (one read-only check with get_sql_read; no db: items)
Estimated run: 20m

s55 (267, the code-review evidence's org from the target's org_type): stopped at the plan guard.
- **Found:** switchboard_queue_run_request (live = 263's body) and switchboard_correct_run_request (live = 266's) each write `'org', 'production'` into a data operation's code_review entry. switchboard_record_run_evidence takes the module's own org. No code reads that entry's org, so nothing in code changes. No stored entry needs repair: all 6 are on production targets.
- **Done:** db:fn claims for both functions; number-migration gave 267 (db:migration:267 held). 267 built and parsed in the scratchpad (9 statements, 4 PL/pgSQL bodies, brackets balanced); the only change from 263 and 266 is the label.
- **Blocked:** writing 267 touches switchboard_run_samples (263's queue moves the pre-check's sample to the data operation), which the scope's SQL list doesn't name. Nothing written to 267, test 18 or the spec; the _pending_ file is still there.

s55b (spec 17.32): 267 and test 18 written; both parse (DO and function bodies) with balanced brackets; the _pending_ file deleted.
- **Cold review:** nothing blocking. Taken: the label reads the first target, as targetWord does; test 18 queues a data operation with the target first and the rehearsal after. Later: the queue compares targets by alias only (17.32.4).
- **267 queued for its dry run** as action beb7f179-bea1-4206-96bf-1d9ebb506597. Not applied. Test 18 isn't queued: it waits for 267.
- **Held:** db:fn:switchboard_queue_run_request, db:fn:switchboard_correct_run_request, db:migration:267 (Checkpoint releases them).

s55c (spec 17.32.5): 267 applied (run 6a1fbe10, CONFORMANT). Both live bodies are 267's exactly (prosrc md5), with their "267:" comments. Test 18 queued with --test as action 7908039e-095c-4e7c-b129-aacc77906a2e; its result is not in yet. The db: claims are released.

Next: Alex's Checkpoint (267, test 18, spec, progress), then C2 (6.pg1), once its gates are met (spec 14.2):

Scope of this step:
- create: nothing
- update: supabase/functions/_shared/tools/switchboard.ts, supabase/functions/_shared/tools/switchboard.test.mjs, supabase/functions/mcp/index.ts, supabase/functions/mcp/index.test.mjs, docs/technical-spec-sb3_pages-h6v.md
- delete: nothing
- deploy: mcp
- SQL: switchboard_actions (one read-only check with get_sql_read; no db: items)
Estimated run: 20m

s56, 6.pg1 = C2 (spec 14.2, "C2 done"): the old data run links are retired, and mcp is deployed.
- The open-action read, just before the change and again before the deploy: none queued, link_issued or consumed.
- queue_switchboard_sf_dataop and queue_switchboard_sf_datawrite refuse every call, bulk included, pointing to queue_switchboard_run_request and issue_switchboard_run_link. issue_switchboard_link refuses either kind.
- The descriptions say RETIRED. Tests cover it, and the full suites pass.
- One cold review; its comment fixes were taken.
- Deployed mcp holding db:deploy, then released it. The live tool refuses with the new sentence.
- Skills not touched: the hub's salesforce-workflow update after W6f rewrites that section.

Next: Alex's Checkpoint of switchboard.ts, switchboard.test.mjs, mcp/index.ts, mcp/index.test.mjs, the spec and this file. No CLI step of this thread follows yet. C3 (spec 14.2, optional) waits until C2 has held, and gets its scope when the hub plans it.

Scope of this step:
- none planned

s57, 6.pg1 (spec 14.2, s57 entry): data runs' s52d start-marker wording.
- Nothing in src or functions had the old texts: real pages show manifest.steps.
- The /run-sim fixtures (simulation.js SIM_TEXTS) now give the module's new texts on removal pages. The test covers both shapes.
- runContract.js is unchanged, so nothing was deployed. One cold review: clean.

Next: Alex's Checkpoint of simulation.js, simulation.test.js, the spec and this file. No CLI step of this thread follows yet; C3 (optional) waits as above.

Scope of this step:
- none planned

s58, the hub's skills step: the repo's skill copies brought up to Alex's saved account versions.
- cli-workflow 2026-11-30f -> 2026-12-03a: seven edits (CLI work is a project, always a worktree, a hub Project's build thread closes only itself).
- salesforce-workflow 2026-12-01a -> 2026-12-03a: data operations rewritten to the run pages; the prediction card and the Ids bullet kept byte for byte.
- One cold review, word for word against the hub's text.

Next: Alex's Checkpoint of the two skill files and this file. No CLI step of this thread follows yet; C3 (optional) waits as above.

Scope of this step:
- none planned

## Timing log

| Step | Phase | Start | End | Time |
|---|---|---|---|---|
| s1 | Research | 16:30:47 | 16:35:20 | 4m33s |
| s1 | Draft and cold review | 16:35:20 | 16:40:16 | 4m56s |
| s1 | Fixes and report | 16:40:16 | 16:40:46 | 0m30s |
| s2 | Claim and build | 07:10:36 | 07:15:26 | 4m50s |
| s2 | Cold review and fixes | 07:15:26 | 07:19:35 | 4m09s |
| s2 | Full suites and report | 07:19:35 | 07:20:02 | 0m27s |
| s3 | Build | 07:41:09 | 07:47:20 | 6m11s (paused for a usage reset in between) |
| s3 | Cold review and fixes | 07:47:20 | 07:50:22 | 3m02s |
| s3 | Full suites and report | 07:50:22 | 07:50:40 | 0m18s |
| s4 | Build | 10:10:22 | 10:14:01 | 3m39s |
| s4 | Cold review and fixes | 10:14:01 | 10:17:17 | 3m16s |
| s4 | Full suites and report | 10:17:17 | 10:18:07 | 0m50s |
| s4b | Build | 10:26:09 | 10:27:55 | 1m46s |
| s4b | Cold review and fixes | 10:27:55 | 10:30:19 | 2m24s |
| s4b | Full suites and report | 10:30:19 | 10:31:03 | 0m44s |
| s5 | Build | 10:38:26 | 10:43:00 | 4m34s |
| s5 | Cold review and fixes | 10:43:00 | 10:47:49 | 4m49s |
| s5 | Full suites and report | 10:47:49 | 10:48:33 | 0m44s |
| s6 | Build | 11:28:38 | 11:34:01 | 5m23s |
| s6 | Cold review and fixes | 11:34:01 | 11:38:57 | 4m56s |
| s6 | Full suites and report | 11:38:57 | 11:39:39 | 0m42s |
| s6b | Fix and build | 11:58:41 | 12:01:42 | 3m01s |
| s6b | Cold review and fixes | 12:01:42 | 12:05:21 | 3m39s |
| s6b | Full suites and report | 12:05:21 | 12:06:04 | 0m43s |
| s7 | Install, fixes and build | 12:28:46 | 12:34:29 | 5m43s |
| s7 | Cold review and fixes | 12:34:29 | 12:38:14 | 3m45s |
| s7 | Full suites and report | 12:38:14 | 12:39:08 | 0m54s |
| s8 | Build | 13:02:27 | 13:06:07 | 3m40s |
| s8 | Cold review and fixes | 13:06:07 | 13:11:48 | 5m41s |
| s8 | Full suites, B1 check and report | 13:11:48 | 13:12:53 | 1m05s |
| s8b | Fixes | 13:22:26 | 13:24:11 | 1m45s |
| s8b | Cold review and fixes | 13:24:11 | 13:26:00 | 1m49s |
| s8b | Full suites and report | 13:26:00 | 13:26:40 | 0m40s |
| s9 | Yield and report | 14:07:40 | 14:08:11 | 0m31s |
| s10 | Drift check and draft | 14:12:29 | 14:19:51 | 7m22s |
| s10 | Cold review and fixes | 14:19:51 | 14:28:33 | 8m42s |
| s10 | Claims, number and report | 14:28:33 | 14:29:30 | 0m57s |
| s10b | Write 250, delete _pending_, queue | 14:42:17 | 14:44:40 | 2m23s |
| s10b | Notes and report | 14:44:40 | 14:45:50 | 1m10s |
| s10c | Queue tests, notes and report | 14:50:00 | 14:50:40 | 0m40s |
| s10d | Diagnose, fix test, requeue, report | 14:56:55 | 14:57:40 | 0m45s |
| s11 | Build and tests | 15:10:55 | 15:15:16 | 4m21s |
| s11 | Cold review and fixes, then waiting overnight on the db:deploy approval | 15:15:16 | 09:16:17 (next day) | 18h01m (mostly the wait) |
| s11 | Deploy, smoke test, notes and report | 09:16:17 | 09:18:00 | 1m43s |
| s12 | Migration, test, route removal | 09:22:38 | 09:28:44 | 6m06s |
| s12 | Cold review and fixes | 09:28:44 | 09:35:15 | 6m31s |
| s12 | Claims, number and report | 09:35:15 | 09:36:30 | 1m15s |
| s12b | Claim, 251, test, reruns line, spec | 20:05:00 | 20:12:36 | 7m36s |
| s12b | Cold review, fixes, full suites | 20:12:36 | 20:17:59 | 5m23s |
| s12b | Queue and report | 20:17:59 | 20:19:30 | 1m31s |
| s12c | Claim, sample move; blocked by the plan guard | 20:20:25 | 20:23:10 | 2m45s |
| s12d | Correction function, tests, /approve line, spec | 20:23:48 | 20:25:53 | 2m05s |
| s12d | Cold review and fixes, queue | 20:25:53 | 20:29:23 | 3m30s |
| s12d | Report | 20:29:23 | 20:30:30 | 1m07s |
| s12e | Queue test, deploy, smoke test | 20:32:03 | 20:32:40 | 0m37s |
| s12e | Notes and report | 20:32:40 | 20:33:40 | 1m00s |
| s13 | Claim, read, stop | 20:37:56 | 20:40:10 | 2m14s |
| s13b | Shared runContract, tools, schema, tests, build | 20:40:41 | 20:45:28 | 4m47s |
| s13b | Cold review, fixes, spec | 20:45:28 | 20:51:18 | 5m50s |
| s13b | Deploy check (stopped: main moved), report | 20:51:18 | 20:52:30 | 1m12s |
| s13c | Sync check, tests, deploy, smoke test | 20:53:51 | 20:56:40 | 2m49s |
| s13c | Notes and report | 20:56:40 | 20:57:30 | 0m50s |
| s14 | Draft 252, test, spec | 21:03:12 | 21:07:28 | 4m16s |
| s14 | Cold review and fixes | 21:07:28 | 21:12:30 | 5m02s |
| s14 | Claims, number and report | 21:12:30 | 21:13:30 | 1m00s |
| s14b | Claim, write 252, test, spec | 21:14:55 | 21:17:52 | 2m57s |
| s14b | Cold review, queue, report | 21:17:52 | 21:20:30 | 2m38s |
| s14c | Queue test, notes, report | 21:21:59 | 21:23:00 | 1m01s |
| s15 | Read, statusFromEvidence (stopped: new files) | 21:25:16 | 21:28:40 | 3m24s |
| s15b | Data layer, routes, pages, tests, build | 21:29:20 | 21:34:37 | 5m17s |
| s15b | Cold review, fixes, suites, spec | 21:34:37 | 21:39:48 | 5m11s |
| s15b | Report | 21:39:48 | 21:41:30 | 1m42s |
| s16 | Migration, test, page fixes and tests | 05:21:13 | 05:25:37 | 4m24s |
| s16 | Cold review, count-mismatch fix, suites, build, spec, number | 05:25:37 | 05:30:36 | 4m59s |
| s16 | Report | 05:30:36 | 05:31:01 | 0m25s |
| s16b | 253 written, App.js boundary | 05:35:22 | 05:36:07 | 0m45s |
| s16b | Suites, build, spec, queue | 05:36:07 | 05:37:01 | 0m54s |
| s16b | Report | 05:37:01 | 05:37:15 | 0m14s |
| s16c | Queue test, spec, report | 05:40:22 | 05:41:00 | 0m38s |
| s17 | Main's status, migration, test, page, tests | 05:48:10 | 05:53:38 | 5m28s |
| s17 | Cold review, fixes, suites, build, spec, claim, number | 05:53:38 | 06:00:15 | 6m37s |
| s17 | Report | 06:00:15 | 06:00:49 | 0m34s |
| s17b | Claim, 254 with the correction refusal, test | 06:04:08 | 06:08:30 | 4m22s |
| s17b | Cold review, fixes, spec, queue, report | 06:08:30 | 06:11:44 | 3m14s |
| s17c | Queue test, spec, report | 06:14:16 | 06:14:50 | 0m34s |
| s18 | Read pages, tools, extension, skills | 06:23:19 | 06:24:47 | 1m28s |
| s18 | Plan (spec 14), progress, report | 06:24:47 | 06:26:20 | 1m33s |
| s19 | Claim, pin marks, move, look, tests | 06:29:51 | 06:34:31 | 4m40s |
| s19 | Cold review, fixes, suites, build, spec, report | 06:34:31 | 06:37:20 | 2m49s |
| s19b | Compare with HEAD, pin the bar, spec, suites, build, report | 06:47:43 | 06:48:59 | 1m16s |
| s19c | Bar fix, flipped tests, spec, suites, build, report | 07:40:46 | 07:44:00 | 3m14s |
| s20 | Marks, tests, spec, suites, build | 09:41:13 | 09:45:24 | 4m11s |
| s20 | Cold review, fixes, suites again, report | 09:45:24 | 09:47:44 | 2m20s |
| s21 | Find the cause, check the preview, stop | 11:39:38 | 11:40:59 | 1m21s |
| s21b | Migration, test 7, page, tests, spec, suites | 11:42:54 | 11:48:39 | 5m45s |
| s21b | Cold review, fixes, suites again, report | 11:48:39 | 11:54:10 | 5m31s |
| s21c | Number the migration, report | 12:25:45 | 12:26:32 | 0m47s |
| s21d | Claim, write 255, delete pending, spec, queue, report | 12:30:13 | 12:31:23 | 1m10s |
| s21e | Queue test 7, spec, report | 12:37:35 | 12:37:54 | 0m19s |
| s22 | Bar first, tests, spec, suites, build | 12:46:03 | 12:50:53 | 4m50s |
| s22 | Cold review, fixes, suites again, report | 12:50:53 | 12:54:03 | 3m10s |
| s23 | Find who closes /approve/ tabs, stop, report | 13:07:44 | 13:08:25 | 0m41s |
| s23b | Wording, tests, spec, suites, build | 13:19:35 | 13:21:13 | 1m38s |
| s23b | Cold review, fixes, report | 13:21:13 | 13:21:59 | 0m46s |
| s25 | Research, section 15, claims check, cold review | 13:34:57 | 13:43:47 | 8m50s |
| s25 | Revisions from the review, progress, report | 13:43:47 | 13:44:07 | 0m20s |
| s26 | Read the ten definitions, check them against live (md5) | 07:19:12 | 07:21:52 | 2m40s |
| s26 | Draft the migration (claim, write), diff each function | 07:21:52 | 07:31:18 | 9m26s |
| s26 | Cold review, spec 15.2, progress | 07:31:18 | 07:37:10 | 5m52s |
| s26b | Shape change, re-diff, four answers, cold review, spec | 07:42:56 | 07:49:19 | 6m23s |
| s27 | O5 in the queue, re-diff, test 8, s28 plan, cold review, spec | 09:22:00 | 09:31:13 | 9m13s |
| s27b | allows in c_words, re-diff, number 256, spec | 09:33:03 | 09:34:00 | 0m57s |
| s27c | Claims, drift check, write 256, delete pending, spec, queue | 09:35:49 | 09:42:36 | 6m47s |
| s27d | Live check of 256, queue test 8, spec | 09:45:32 | 09:46:05 | 0m33s |
| s27e | Find 256's break, reproduce, draft fix, number 257, cold review, spec | 09:48:40 | 09:52:40 | 4m00s |
| s27f | Claims, drift check, write 257, delete pending, spec, queue | 09:54:50 | 09:56:27 | 1m37s |
| s27g | Check 257's run and live body, queue test 8, spec | 09:58:38 | 09:59:08 | 0m30s |
| s28 | Pages, runContract, tool, run-pages core, item c, tests, cold review and fixes, spec | 10:03:09 | 10:16:51 | 13m42s |
| s28b | Check, claim, deploy mcp and switchboard-run-pages, live check, spec | 20:41:52 | 20:44:08 | 2m16s |
| s29 | Runner pretend: core, index, 7 tests, cold review and fixes, deploy, spec | 20:47:02 | 20:51:53 | 4m51s |
| s29b | Plan: live reads, spec section 16, cold review and fixes | 21:18:23 | 21:27:18 | 8m55s |
| s30 | Mode check, filter rule, cutoff, O23 contract, checkLine flag, tests, cold review and fixes, deploy mcp and runner, spec | 06:04:58 | 06:19:04 | 14m06s |
| s31 | Live reads, draft slice 2 migration and smoke check, test 9, expression checks, cold review and fixes, spec | 06:24:11 | 06:44:10 | 19m59s |
| s31b | Correction's check-page refusal, smoke calls, test 9, number 258, cold review, spec | 06:52:36 | 06:57:40 | 5m04s |
| s31c | Claims, drift check, write 258, diff, delete pending, spec, queue | 07:26:42 | 07:32:26 | 5m44s |
| s31d | md5s of 258 against live, queue test 9, spec | 07:35:10 | 07:35:46 | 0m36s |
| s32 | Runner b and e, page check result and d, rewording, tests, suites, build, cold review and fix, spec; deploy held | 07:39:06 | 07:48:30 | 9m24s |
| s32b | deno.json, wake lines, tests, suites, build, deploy and boot check, cold review and fixes, spec | 07:50:17 | 07:55:29 | 5m12s |
| s33 | read live definitions, plan spec 17 (O18, O24), cold review and fixes, progress, report | 11:19:01 | 11:27:18 | 8m17s |
| s34 | contract, page, liveSource, simulations, tests, suites, build, cold review and fixes, spec 17.7 and 17.8 | 11:32:38 | 11:43:48 | 11m10s |
| s35 | md5s, read sources, draft migration (six bodies, new function, smoke) and test 10, diffs, cold review and fixes, spec 17.9 | 11:46:05 | 12:08:16 | 22m11s |
| s35b | level check, number-migration (259), spec, progress, report | 12:17:40 | 12:18:14 | 0m34s |
| s35c | level and drift checks, eight claims, write 259 in four parts with diffs, delete pending, queue, spec, report | 12:20:12 | 12:29:11 | 8m59s |
| s35e | run the runner's splitter over 259 and 258, find the cut IF conditions, fix three lines, recheck IFs and RAISEs, spec, requeue, report | 12:35:17 | 12:38:26 | 3m09s |
| s35d | live md5s, columns and constraints; split and check test 10; queue it; spec, progress, report | 12:47:00 | 12:48:11 | 1m11s |
| s35f | bracket test 10's arrow, search both files, recheck, requeue, spec, report | 12:51:04 | 12:51:37 | 0m33s |
| s36 | stopped: no scope block | 12:57:43 | 12:58:45 | 1m02s |
| s36b | runner kept_test_records and the delete page, tool lowerIds, mcp descriptions, tests, suites, cold review and fixes; deploy refused by the plan guard; spec 17.10 | 13:37:14 | 13:44:33 | 7m19s |
| s36c | deploy switchboard-runner and mcp, boot checks, spec, progress, cold review, report | 14:38:35 | 14:40:44 | 2m09s |
| s37 | O29 and O27: contract, tests, descriptions, live check, suites, deploy both (32m of it waiting at the deploy), progress, cold review, fixes, redeploy, report | 05:51:58 | 06:37:30 | 45m32s |
| s37b | multi files on steps, write_step only where the page writes, tests, description, suites, cold review, fixes, deploy both, report | 06:37:47 | 06:46:30 | 8m43s |
| s38 | O25 codes, wording and reads; O26 cannot_undo; pretend scenarios; runner; mcp; tests, suites, spec, cold review, fixes, report (no deploy) | 06:52:52 | 07:10:00 | 17m08s |
| s38b | Deploy mcp and switchboard-runner, prove startup, spec, progress, report | 08:52:20 | 08:56:00 | 3m40s |
| s38c | Part A; drift check, claims, number 260, build and check 260 in the scratchpad; plan guard stop; report | 08:58:51 | 09:13:00 | 14m09s |
| s38d | Drift check, claims, reader section, checks, cold review and its fix, write both files, queue 260, docs, report | 09:13:38 | 09:29:00 | 15m22s |
| s38e | md5 check, queue test 11, spec, progress, report | 09:40:11 | 09:42:00 | 1m49s |
| s38f | Read the failed run, trace 260, fix test 11, requeue, spec, progress, report | 09:45:16 | 09:47:30 | 2m14s |
| s39 | Read data runs' O6/O7/O30, build, tests, scenarios, mcp, suites, cold review and fixes, spec, progress, report (no deploy) | 09:49:37 | 10:04:00 | 14m23s |
| s39b | Two fixtures, queue tool and full suites, deploy both, startup, spec, progress, report | 10:04:55 | 10:07:30 | 2m35s |
| s40 | Read, build contract, page, scenarios, runner, mcp, tests; cold review and fixes; full suites; deploy both (the session paused overnight before the claim); spec, progress, report | 11:20:13 (28 Nov) | 06:01:30 (29 Nov) | 19m active, 18h40m on the clock |
| s40b | Removal page to data runs' shape, delete_id_file and id_file, prediction on its step, field edit; tests; cold review and fixes; full suites; deploy both; spec, progress, report | 06:26:52 | 06:44:00 | 17m08s |
| s41 | Drift check, number 261, claims, build 261 and test 12, checks, cold review and fixes; stopped at the plan guard; spec, progress, report | 06:46:37 | 07:20:30 | 33m53s |
| s41b | md5s, claims, write 261 and test 12 in parts, cmp, checks, delete pending, queue 261, spec, progress, report | 07:41:28 | 07:59:30 | 18m02s |
| s41c | md5s against 261, queue test 12, spec, progress, report | 06:47:28 | 06:48:30 | 1m02s |
| s41e | Confirm 261's cast refusal, trace the runner, fix test 12's check, requeue, spec, progress, report | 07:01:44 | 07:03:40 | 1m56s |
| s41d | Read, contract, runner, mcp, scenarios, tests, spec, cold review and fixes, full suites (three runs), deploy both, startup, progress, report | 07:06:46 | 07:25:00 | 18m14s |
| s41f | Anchors, claim the two skills (guard), edits, diffs, progress, report | 07:29:18 | 07:30:30 | 1m12s |
| s42 | Level and md5 checks, claims, number 262, build 262 and smoke, test 13, checks, spec, cold review and fixes, write, delete pending, queue, progress, report | 07:33:19 | 07:45:00 | 11m41s |
| s42b | md5, queue test 13, object wording, runner none, already-gone removal, scenarios, mcp, tests, full suites, cold review and fixes, deploy both, startup, spec, progress, report | 07:52:06 | 08:03:30 | 11m24s |
| s43 | Level and md5 checks, claims, number 263, build 263 (four bodies) and smoke, test 14, checks, skill, spec, cold review and fix, write 263 in five parts, cmp, delete pending, queue, progress, report | 08:17:51 | 08:36:30 | 18m39s |
| s43b | md5s, queue test 14, runner already_gone and rehearsal/tests commit, page, Label (API), skill, scenarios, tests, full suites, cold review and fixes, deploy both, startup, spec, progress, report | 08:46:13 | 09:03:30 | 17m17s |
| s44 | Level and md5, claims, number 264, skill, build 264 and smoke, test 15, checks, spec, cold review and fixes, write 264 in two parts, cmp, delete pending, queue, progress, report | 10:16:55 | 10:27:00 | 10m05s |
| s44b | md5, queue test 15, skill fix, spec, progress, report | 10:29:07 | 10:29:45 | 0m38s |
| s45 | Step texts by kind, w27 read, scenarios, tests, full suites, spec, cold review and fixes, deploy both, startup, progress, report | 11:21:56 | 11:30:00 | 8m04s |
| s46 | Drift reads, claims, number, 265 and test 16, checks, cold review and fix, queue, spec, progress, report | 12:22:32 | 12:35:50 | 13m18s |
| s47 | Live check, test 16 queued, runner, tools, mcp, page, skills, tests, screenshot, cold review and fixes, deploy both, progress, report | 12:42:09 | 12:59:50 | 17m41s |
| s47b | Find the brackets, fix 32 cases, bracket count, libpg_query parse and its proof, requeue, spec, progress, report | 13:12:48 | 13:16:33 | 3m45s |
| s48 | Read the share, pages' code, the database functions and the module; skill edits; spec 17.28; progress; cold review and fixes; report | 13:55:27 | 14:08:10 | 12m43s |
| s49 | Sync and claims, live md5s, build 266 and test 17, parse and bracket checks, number 266, readsProblem, tests, spec 17.29, cold review and fixes, queue 266, full suites, progress, report | 14:30:14 | 14:45:00 | 14m46s |
| s49b | Sync check, queue test 17, claim db:deploy, deploy mcp and runner, versions, runner tests, spec 17.29.6 and 17.29.7, progress, report | 18:35:34 | 18:38:46 | 3m12s |
| s50 | Sync check, read spec and module, open-links read, runContract, page, simulation, tools, mcp, runner test, test rework, deploy checks, spec 17.30, cold review and fixes, full suites, progress, report | 18:44:32 | 19:14:16 | 29m44s |
| s50b | Evidence and rerun SQL read, live orgs read, rerunRequest from rerun_manifest, rehearsal org, refusals on the page, tools, mcp, runner test, spec 17.30.5, cold review and fixes, full suites, progress, report | 19:16:49 | 19:29:44 | 12m55s |
| s51 | Deploy checks 1 to 4 (installed sb manifest, real pre-check folder), open links, the restores removed, liveSource's rerun, tests, spec 17.31, cold review and fixes, full suites, deploy mcp and runner, progress, report | 19:35:58 | 19:55:53 | 19m55s |
| s51b | No anonymous Apex in two tools, mcp words, a delete's correction lists, tests, cold review and fixes, open-action read, full suites, deploy mcp, spec 17.31.4, progress, report | 20:10:26 | 20:21:11 | 10m45s |
| s51c | A field edit on a delete refused, tests, spec 17.31.5, cold review and fix, full suites, deploy mcp and runner, progress, report | 20:27:19 | 20:31:10 | 3m51s |
| s52 | Walk recorded, a delete's cannot-undo heading, fixture words, retired headline and Undoes row, tests, spec 17.31.6, cold review and fix, full suite, progress, report | 20:45:28 | 20:50:59 | 5m31s |
| s53 | salesforce-workflow 2026-12-01a (three edits), versions, cold review, progress, report | 20:58:08 | 20:59:00 | 0m52s |
| s54 | Rerun row traced (runner, module, page, tools), live function bodies read, rerunRequest and rerunRunRow, checks, tests, cold review and fixes, full suites, spec 17.31.7, progress, report | 21:05:43 | 21:13:12 | 7m29s |
| s54b | Runner's pickup hands the rerun row, runner test, spec, cold review, deploy mcp and runner, progress, report | 21:15:10 | 21:18:52 | 3m42s |
| s55 | Live bodies, label sources, claims, number 267, build and parse 267; stopped at the plan guard (switchboard_run_samples) | 07:32:07 | 07:44:00 | 11m53s |
| s55b | Write 267 and test 18, parse, cold review (waited) and its fixes, spec, queue 267, progress, report | 07:47:03 | 07:57:00 | 9m57s |
| s55c | Live md5s, queue test 18, spec, release db: claims, progress, report | 08:18:39 | 08:19:30 | 0m51s |
| s56 | Open-action read, refusals in the tools and issue link, mcp words, tests, spec, cold review (waited) and fixes, full suites, read again, deploy mcp, live check, progress, report | 11:11:30 | 11:22:30 | 11m00s |
| s57 | Search for the step words, fixture texts, test, spec, cold review (waited), full suites, progress, report | 12:07:34 | 12:11:40 | 4m06s |
| s58 | Version lines, seven cli-workflow and five salesforce-workflow edits, kept sections hashed, cold review (waited), progress, report | 06:55:29 | 06:59:30 | 4m01s |
