# Progress: sb3_runpages-w4p (Switchboard 3.0, phase 7b data runs: three small fixes in alfred-v5)

Build thread under the Switchboard 3.0 Project. alfred-v5 only; the switchboard repo is another thread's.

| Step | Work | Est | DB items | State |
|---|---|---|---|---|
| s1 | read-only plan | 8m | | done |
| s2 | build all three with tests: queue backstop SQL (pending, not queued), runner retry, D10 | 25m | | done, not committed |
| s3 | claim, number the migration (268), live md5 against 267, count queued multi undos | 5m | db:fn:switchboard_queue_run_request, db:deploy, db:migration:268 | done |
| s3b | write 268_multi_undo.sql, NNN to 268 in the test, delete the _pending_ file, queue both, deploy switchboard-runner | 15m + approvals | the same, held from s3 | done; SQL queued, not yet approved |
| s4 | follow-ups: the test result, claims released after the Checkpoint, the guard's false positive | 5m | | |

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

## Timing log

| Step | Start | End | Took |
|---|---|---|---|
| s1 | 14:56:37 | 14:59:48 | 3m 11s |
| s2 (to the report) | 15:07:07 | 15:19:49 | 12m 42s |
| s3 (to the report) | 16:37:01 | 16:38:08 | 1m 07s |
| s3b (to the report) | 19:58:39 | 20:03:24 | 4m 45s |

## Next step's scope

s4 (sb3_runpages-w4p-s4), after Alex approves 268, the test runs and the Checkpoint is done:
- create: nothing
- update: docs/progress-sb3_runpages-w4p.md
- delete: nothing
- deploy: nothing
- SQL: none (read-only: the test run's result, and the live comment on switchboard_queue_run_request)
- Estimated run: 5m
