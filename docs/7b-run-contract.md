# Switchboard 3.0 phase 7b: the run contract (approved Dec 4, 2026; revision 5)

The build copy of design doc section 7b.0, with every amendment folded in. Both 7b build threads build against this file: sb3_runpages-w4p (alfred-v5, 7b.1) and the switchboard 7b.2 thread. Neither thread changes this contract without the hub (switchboard3_design-g2x).

Revision 2 (Dec 4, hub message switchboard3_design-g2x-m1): 7b.1's field names adopted; rehearsal.expect shape; the 50,000-Id rule removed; the upsert undo page kept; read levels removed from org setup too; section 11, the code review payload; section 12, the deploy order.

Revision 3 (Dec 4, from the audit's s14): two more code checks in section 7; the PIN baseline under "Fewer PINs"; section 13, the large Id file test for 7b.3; what the page shows (queries in full, not sf commands) under "Every org alike".

Revision 4 (Dec 4, hub message switchboard3_design-g2x-m3, answering 7b.1's s7): option B's resend takes a fresh backup (section 6); the logic run's three requests are three page phases built in 7b.1, the job Id lives on the request's outcome, and a passed Check results marks what it removed as gone (section 7); 7b.1's three narrow rules accepted (section 14).

Revision 5 (Dec 5, hub message switchboard3_design-g2x-m12, answering 7b.1's results): the read label rule corrected (a grouped field returns values); describes and the object list removed, with field lookups by SELECT on EntityDefinition and FieldDefinition (section 9); the IWH example's label corrected.

## The rule

If Alex can see it in full and approves it, the tool runs it. The tool checks what it cheaply can and reports PASS or FAIL. It never refuses an operation Alex approved because it can't prove it, and no check triggers an undo, a rollback or any other action by itself. Limits that only refuse a malformed request (a missing field, a bad checksum, a payload over its size) are fine, and each is listed in its thread's plan report.

**Kept (guards for Alex's goal):** Alex's approval of every run and read on its Alfred page; the vault, PIN and Teller for vaulted orgs; the typed count before any production write; a run stops at its first failing step; failure tolerance, reported; the backup on every run, kept on Alex's PC; read results expire after 10 minutes and come back once; the CLI never commits, pushes or touches production; claims.

**Removed (each was a refusal on an approved operation):** the AND-only filter grammar and its no-parent-field side effect; the 200-Id cap; the 50,000-Id rule for logic runs; one value per update; rehearsal TEST records of the target object only; read-back at the written value as a pass condition; the logic template's single change with no DML; the read query format (no relationship fields, GROUP BY or HAVING); the read levels (in orgs.json, org setup by link, reads), productionFullData, contractAllowsClaude and the stored production_full_data column; the custom-undo request path; the part-way stop of a bulk write.

**Every org alike.** A vaulted org's commands go through Teller with Alex's PIN; an unsecured org's through Alex's own sf login. Either way Alex sees and approves the run on its Alfred page, and the run window on his desktop shows each step and takes the typed count.

**What "in full" means (Alex, Dec 4).** The page shows every query, WHERE clause and value in full; that is what Alex checks. The steps stay in plain words. The page does not show the sf commands: the helper builds them at run time (Id splits, temporary paths, checksums), so a copy drawn by Alfred could drift from what runs. On a vaulted org the Teller window lists the commands before the PIN.

## Field names (7b.1's mapping, adopted)

Existing names are kept where they already work: `operation.object` (the object), `counts.expected` (the expected count; the fingerprint, total_count and typed count use it), `selected_by.text` (diagnosis's why). New values sit under `operation.values`, so the queue's comparison between a write and its pre-check covers them. The logic run's declaration is `operation.writes`. The full mapping is in sb3_runpages-w4p's progress file.

## 1. Selection (selected_by)

- `soql`: `{kind: soql, where}` with `operation.object`, `counts.expected` and `selected_by.text`. The WHERE is diagnosis's own, any valid SOQL (OR, NOT, IN, NOT IN, LIKE, relationship fields, subqueries), at most 90,000 characters, with no SELECT, FROM, LIMIT or ORDER BY of its own. The page shows it in full. The pre-check counts it and backs up every selected record by it. A correction to the WHERE reruns the pre-check in full.
- `ids`: inline (up to 10,000) or `ids_file {path, sha256, count}`, no cap. The code splits a long list into as many queries as SOQL's 100,000-character limit needs, never one giant query. Writes go in files, so the count doesn't matter there.
- `file`: insert and upsert as today, and now update (section 2).
- The old structured `filter` is removed.

## 2. Values (update)

- `operation.values.one`: `{fields: {Field: value, ...}}`, 1 to 100 fields, the same values for every selected record; `null` blanks a field (sent as Salesforce's blank marker).
- `operation.values.per_row`: `{file, columns, sha256}`: Id first, then 1 to 99 field columns, one row per record. Selection is the file's Ids. The pre-check refuses repeated or unknown Ids and checks the checksum, as upsert's file does today.

## 3. Batch size

- Logic runs only: `batch_size {size, why}`, 1 to 200, is the batch scope, with diagnosis's reason on the page. A small-scope job over many records (for example reprocessing 1,000 Ids one at a time) is a logic run.
- Bulk operations keep the bulk API; Salesforce splits them itself. No REST write path.

## 4. Success check (check)

- `{mode: read_back}` (default): every written record reads back at its value.
- `{mode: separate, query, reason}`, shown on the page; success is diagnosis's query, run separately.
- Either way it is feedback only, to Alex and Claude.
- Bulk writes run to the end on every org and report failures against the tolerance. No part-way stop.

## 5. Rehearsal (rehearsal)

- `setup` (optional, up to 10 steps): sandbox steps before the operation, for example `{insert: {object, file}}` so the org's triggers build the records the operation needs.
- `test_records`: a SOQL that finds every TEST record the rehearsal made, trigger-made records included.
- `expect`: `{key_field, pick: [values], skip: [values]}`. key_field is a field the set-up data fills in (records built by a trigger often have no meaningful name), for example AB_Number__c values TEST-Q8D-REH-1 and so on. The rehearsal runs the selection restricted to the TEST records and must pick exactly the `pick` values and none of the `skip` values.
- Clean-up deletes everything `test_records` finds, children before parents, unless the request keeps them (`keep_test_records`).

## 6. Data operation page (option B)

- Alex types the count before the request goes. The request's first commands re-run the fresh checks (records match the backup, the login can write, automation unchanged) and the count; if any differ, the request stops before the write.
- On a stop, the page comes back to the same screen with `outcome.stopped.fresh {count, inside_tolerance}` (7b.2 supplies it) and Alex may type the correct count (`switchboard_retry_run` takes it). Each retry is a new request (a new PIN on a vaulted org).
- **A resend after the count moved takes a fresh backup (Dec 4).** Once Alex has typed a new count, the selected records are no longer the ones backed up at pre-check, so "records match the backup" can't hold. The resend's request backs up every record selected now, just before the write, in the same request (no extra PIN), and the write's undo page restores from that fresh backup. The login and automation checks run as usual. The page says the backup was retaken.
- The write, its wait and the read-back run in the same request. Large results go to the request's outbox; large inputs go through the Teller inbox (by SHA-256, up to 200 MB per file).

## 7. Logic run

- Alex reviews the class on the code review page, so it isn't restricted to a narrow shape. Steps may insert, update and delete, on the selected object or others, in any order, with scope-wide lookups in the query step. `operation.writes [{object, operation, fields}]` (1 to 20 entries) declares every object, operation and field the class writes; the page shows it; the cold review checks the class against it, so nothing is written that the page doesn't name. The cold-review checklist and templates.test.mjs change to match.
- Selection: diagnosis chooses `class.input`: an Id file (no cap), or the class's own query (no upload). Scope is `batch_size`.
- finish() emails the user who started the batch (Alex's login): status, records processed, errors. That is Alex's cue for "check results". salesforce-workflow says so.
- Three requests (three PINs on a vaulted org), and **three page phases, built in 7b.1** (Dec 4), so Alex sees the code check's result before anything writes:
  1. "Deploy and count": deploy the class with named tests, read the class back from production (the code checks below), count. Alex sees PASS or FAIL and the count.
  2. "Start": Alex types the count, then the request uploads the Id file (if any) and starts the batch, recording its job Id.
  3. "Check results", sent by Alex after the email: read the job by Id (status, batches, errors), the read-back of what was declared, remove the class and its test, delete the Id file. The removal page (remove_temp_code) stays as a fallback.
- **The job Id** lives on the logic request's outcome as `outcome.job {id, started_at}`, written by the runner from request 2's result (7b.2 supplies it). Check results reads it from there.
- **Check results' findings** are stored on its run's result (`result.check_results`); the runner passes them through to the page.
- **A passed Check results marks what it removed as gone:** the class and its test once read back as absent, the Id file once deleted. The page and remove_temp_code then stop saying they were left. Anything whose removal failed still shows as left.
- The code check (Alex, Dec 4): the helper builds every deploy package from the review's commit (section 11) itself, each file taken at that commit into a temporary folder, never from the working tree; after request 1 it compares the class read back with the file at that commit and stops before request 2 on any mismatch. Origin: a bungled git state once deployed an old class.
- Two more code checks (audit s14, Dec 4), both before request 2, reported PASS or FAIL like the class comparison:
  - the class's -meta.xml read back (API version, status) matches the -meta.xml at the commit, as the class body does today (about 10 lines in codeIn);
  - the reviewed commit is on GitHub (on origin, any branch), not only on Alex's PC. Checked before request 1, so nothing deploys from an unpushed commit.
- Failed records and reasons are kept for logic runs (must-fix).

## 8. Undo

- Backup on every run. The standard undo pages for updates (one value or per row, put back from the backup), inserts, and upserts (kept as it is, now with its failed-records file, the must-fix). Anything else is hand-run Apex outside Switchboard. Every undo names the request it undoes: `undo_of.request_id` required in the page, the tool and the queue function. /rerun refuses a logic run. An undo uses the latest backup of the run it undoes (section 6's fresh backup when there is one).

## 9. Reads by link

- A read is `{alias, production, queries: [{label, soql}]}`, 1 to 10 queries, unique labels of at most 60 characters, each query a SELECT of at most 20,000 characters, the payload at most 100,000. Any valid SELECT, relationship fields, GROUP BY, HAVING and aggregates included. The page shows each query in full.
- The page labels each query: "Counts only" when the SELECT list holds only COUNT(), other aggregates (SUM, AVG, MIN, MAX), Id, CreatedDate or LastModifiedDate. Any other field returns its values, grouped fields included: a field in GROUP BY comes back as one value per group, so it is a record value. Those queries read "Returns record values: <the fields>". A label, never a refusal.
- Reads are SELECT only. Describes and the object list are removed as read kinds. A field or object lookup is a SELECT on EntityDefinition or FieldDefinition; 7b.2's helper must allow those queries.
- Results expire after 10 minutes and come back once. On a vaulted org one read is one Teller request (one PIN).
- Org setup: the read level goes from orgs.json and sb org (7b.2) and from the org-setup link (7b.1). The org-setup link sends no vault or domain settings; vaulted adds stay in the terminal.
- C3: switchboard_issue_link no longer issues the retired data-run kinds (sf_dataop, sf_datawrite, sf_read_prod_data); their tools, approve-page renderers and runner kinds go. sf_dataquery stays.

## 10. Deployments (sb prod)

- Three modes: validate and deploy in one step; validate only; make live later (quick deploy of a validated job, within Salesforce's 10 days). Deletions are destructive deploys in all three. Named tests only, always. Every package is built from a commit, as in section 7. On a vaulted org every mode goes through Teller.

## 11. Code review payload (confirmed Dec 4)

- The helper gets a `code_diff` item from /pending for a review that has no diff yet, and sends it to a new runner route, `POST /code-diff`, with the pickup key: `{review_id, repo, commit (40 hex), base_commit (40 hex), files: [{path, old_path?, status: added|modified|deleted|renamed, patch}], git_version}`, the patch being `git diff -U10` with no colour, the whole payload at most 2 MB.
- `switchboard_record_code_diff` (service role) stores it once on new switchboard_code_reviews columns: commit_full, base_commit, diff (jsonb), diff_sha256, diff_at. It refuses a commit that isn't the review's.
- `record_switchboard_code_review` keeps findings and notes as `{path, line}`, requires the full commit, and stops taking old_text and new_text.
- The page shows the full commit id and the parsed patches. Until the diff arrives it says "Waiting for the desktop helper's diff", and Reviewed stays off.
- The logic run deploys from this same commit (section 7), so what Alex reviews is what is deployed, and production is checked against it.
- This closes two of the audit's s14 gaps: the review page's text now comes from git at the commit, and 7-character commit prefixes are gone (the full 40 characters are required).

## 12. Deploy order

- No client run happens before 7b.3, so run pages and the review page may stop working between 7b.1's deploy and 7b.2's.
- Reads by link must not break: 7b.1 builds and commits its reads work but holds its deploy until 7b.2's helper side of reads is ready; then both go live together. The hub says when.
- The runner refuses a phase it doesn't know, so a helper older than 7b.2 can't run the logic write again when sent Check results (7b.1's s8).

## 13. Tests for 7b.3 (added from the audit's s14)

- A logic run in the sandbox with a large Id file (well over 50,000 Ids), to see where Apex's 6 MB heap limit stops the class's start. The pretend org doesn't model the heap, so only a real org shows it. A failure here is an error, not a wrong write; the result goes in the salesforce-workflow rewrite (7b.4) as the practical size.

## 14. Narrow rules kept (7b.1's s6, accepted Dec 4)

Each asks for fresh evidence when the selection itself changed; none refuses an approved operation.
- A logic pre-check that selects by Ids still counts with the count_filter step.
- Changing a per-row values file in a correction needs a new pre-check (the file is the selection).
- A data operation's rehearsal must equal its pre-check's.

## Fewer PINs

Each page groups its sf commands into as few Teller requests as its order allows: pre-check 1, data operation 1, undo 1 or 2, logic run 3, read 1. Alex approves a Teller request within 3 minutes of it arriving, so a page sends one only when Alex starts it. A request runs up to 120 minutes and stops at its first failing command. prod_auth's s7 (its Project) lets a large Id file through for the logic run's upload and raises the Ids per query through Teller.

Baseline before 7b.2 (prod_auth, Dec 4): the first pre-check through the Teller (6 Accounts on the vaulted sandbox commondefense-actblue) took 8 PINs: count 3 (2 of them the identity check), login check 1, automation 1, backup 4. 7b.2's target is 1. The extra PIN on a first read of an object ("this query changed once the field types were known") is fixed by prod_auth's s7.

## Examples (diagnosis's requests, shortened)

- Common Defense 1: update GiftCommitmentSchedule; selected_by soql where "EndDate != null AND GiftCommitment.Source__c = 'ActBlue'"; values one {EndDate: null}; check read_back; rehearsal setup inserts fake actblue__Data__c rows, test_records finds the plans and schedules they made, expect by a key field the fake rows set.
- Common Defense 2: update actblue__Data__c; selected_by ids (about 23); values one {actblue__ReprocessDonation__c: true}; check separate, with diagnosis's query for status and Gift_Transaction__c.
- Common Defense 3: logic on GiftTransaction; class.input the class's own query with the CreatedDate window and "Id NOT IN (...128 Ids...)"; steps Unpaid, link, Paid; batch_size as diagnosis decides. The existing actblue_link_installments_batch is removed first by an sb prod destructive deploy.
- IWH P7, two runs: (1) update actblue__Data__c, values per_row (Id, actblue__opportunityid__c), 40 rows; (2) delete Opportunity, selected_by ids (40).
- IWH verification: one read of 8 queries, including "SELECT actblue__APIID__c, COUNT(Id) FROM Opportunity WHERE actblue__APIID__c != null GROUP BY actblue__APIID__c HAVING COUNT(Id) > 1", labelled "Returns record values: actblue__APIID__c" (it returns each duplicated API Id).
