# Switchboard 3: the run and code review pages (sb3_pages-h6v)

The pages thread of Switchboard 3: new Alfred approve pages for Salesforce data runs, and a code review page for
Salesforce code. The design's source of truth is the Claude Doc "Switchboard 3: the agreed paper walk"; this spec holds
everything the thread needs from it, the screens Alex agreed in chat, and three later changes from the design thread.
Plan agreed at sb3_pages-h6v-s1-m2p7; Alex's decisions on its twelve questions are in part 12.

## 1. Rules for this thread

- **Beside, not instead.** The new pages are built beside today's approve page. src/switchboard/ApprovePage.jsx, its
  link kinds, switchboard_issue_link, switchboard_consume_link and switchboard-runner are not changed: client fixes run
  on them. Switching over is its own later item (part 11, C), approved separately.
- **NO HEARTBEAT.** No polling of Supabase, no continuous checks, no last-seen pings, no timer that checks in. Work
  starts only from Alex's action. Status is read at the moment it is needed: when a page opens and when Alex clicks a
  button. Nothing refreshes on a timer. The one exception agreed (Q6) is a single 2-second wait for the extension's one
  reply to one question, never repeated.
- **Sample data first.** Until the data runs thread exists, every page is built against made-up sample data. Every page
  shown that way carries the SIMULATION strip and can touch no org.
- **The look.** New UI reuses today's approve page: its classes, banners, primary-bg panels, pills and the
  "Reason for not running (optional)" input (copied into src/switchboard/runs/look.js; what ApprovePage exports is
  imported). Confirmations follow today's page: one click, buttons disabled while busy (Q12).
- **Testing** is in desktop Chrome against this worktree's local dev server.
- **Database** work follows mcp-platform: register_table on every new table, explicit grants (authenticated and
  service_role, nothing for anon), SQL queued with scripts/sql-queue.mjs, check_platform_conformance CONFORMANT at the end
  of every migration block, _pending_ file naming, db: claims just in time (after gitsync and the drift check).
- At double the agreed estimate, stop and ask. Never commit, push or merge.

## 2. Owned elsewhere

| What | Owner |
|---|---|
| The new helper action kind (proposed `sf_run`): switchboard_actions' kind constraint, the guard trigger branch, switchboard_needs_click, inserting a row already consumed, and the pickup that hands it out. Today's guard forces every new row to queued with no link. Phase B waits on it (Q5). | plumbing (sb3_plumbing-n7c) |
| The 15-minute pickup expiry, including the migration that changes the pickup functions. These pages only display the result. "Not started" is agreed: part 4.5. | plumbing |
| The extension: injecting into /run/ and /review/ pages (today it injects only into https /approve/<token>), a page mark saying it is there, the desktop answer (part 6), and the new result lines in its POST_LINE allow-list (part 4.4), including `cancelled: <reason>` on a run line (today only sql lines carry a reason), and storing and matching those lines by the link id rather than the action id (today postlineStep requires the line to contain the action id). | plumbing (switchboard repo) |
| **Proposal for plumbing, the desktop check (A3, src/switchboard/runs/desktopCheck.js).** (1) Page mark: on injecting into a /run/ or /review/ page, the extension sets `data-switchboard-extension="<extension version>"` on `<html>`. (2) The page sends `window.postMessage({type: "switchboard-desktop-check", id}, location.origin)`, `id` a fresh UUID per ask. (3) The extension answers once, within 2 seconds, with `window.postMessage({type: "switchboard-desktop-state", id, extension_version, panel, helper}, location.origin)`: the same `id`; `panel` true only if the Switchboard side panel is open and connected; `helper` true only if the desktop helper is running; both booleans. (4) The page takes the first reply from its own window and origin with its id, and ignores anything later: both true → running; one false → that one isn't running; both false → neither; no reply with the mark → no answer; no reply and no mark → no extension. (5) Asked only at page open, on "Check again" and at the Approve click; the extension never sends a state unasked. | plumbing (switchboard repo) |
| The helper action carrying the link id (payload.link_id) and reporting its result line under it, including for a resent run. | plumbing and data runs |
| The data runs themselves, the helper, terminal windows, the typed count, the backup and results files, sending the sample record to Alfred. | data runs thread (switchboard repo) |
| The cold review checklist line "every Claude's note matches the change it sits on". | skills (not this thread) |
| An Alfred code review for Alfred's own code. | not planned |

## 3. The agreed design

### 3.1 Every page, parts in this order

1. **SIMULATION strip** (purple, top) on any page built on sample data.
2. **Red "APPROVAL REQUIRED" bar**, only while the page offers an Approve button. New pages drop the small "Approve"
   heading under "Alfred" (today's pages keep it until the switch-over).
3. **Banners**, today's size. Orange-400 "PRODUCTION, LIVE CLIENT DATA" with a smaller second line inside: "Read only,
   nothing changes." or "This changes N live records.". Sky-700 "SANDBOX, TEST RECORDS ONLY" with its second line. A page
   that touches both shows both. No red "production full data" banner: orange is a warning, red only a problem.
4. **The tool's headline** in bold, then "Project" and the project code, keeping the data-switchboard-project and
   data-switchboard-kind marks the extension reads.
5. **Phase header** (for example "Pre-check and rehearsal prior to data operation"), then client and org.
6. **Large count sentence** ("This changes 45 live records of Gift in example-prod.") on pages that write (data
   operation, undo) only.
7. **Problem box**: the problem label (P1, P1a) and the problem in diagnosis's words; What changes (tool-built from the
   request, never typed); Selected by; Org; Count; Side effects, in diagnosis's words (required: a request without it is
   refused before any link, and the refusal says to add it; the tool writes no "can't be undone" text of its own);
   Diagnosis allows (when it allows anything).
8. **Status line**: each phase with passed, waiting or not started, its time, and "valid until" (24 hours from the oldest
   evidence still in use); the request version and when it was corrected; kept sandbox test data and temporary code in
   production, when any.
9. **"Changed since you last approved"**: only after a correction; old and new side by side, with the reason in
   diagnosis's words.
10. **Sample record**: one record, now and after (not on the pre-check page, which reads it).
11. **Undo line**: the undo level, its mechanics and deadline only (for example "Undo: standard. Deletes them again.").
12. **"This run will:"** grouped under headers, each step a statement (no questions), each with a Production pill
    (today's orange-100 mono pill) or a Sandbox pill (sky-100). Groups: pre-check page "Production pre-check" and
    "Sandbox rehearsal"; data operation and undo pages "Before the write", "Write", "After the write". Then "The run
    stops at the first step that fails."
13. **Desktop line** (part 6). Runs are approved from the desktop browser only.
14. **"After you approve"**: the 15-minute pickup (plumbing's; else "Not started. Nothing ran." with Try again), what the
    terminal does (including the typed count), what comes back to Alfred.
15. **Details block**, closed by default: run tag, run folder, hashes, every query in full, any added Ids.
16. **"Reason for not running (optional)"**, then the Approve button and "Don't run". Approve labels: "Approve this run
    on PRODUCTION", "Approve this run on SANDBOX", "Approve this run on PRODUCTION and SANDBOX", "Approve this UNDO on
    PRODUCTION".

### 3.2 Screen by screen

**a. Pre-check and rehearsal page** (one approval: production reads plus a sandbox rehearsal).
- Production pre-check: count how many of the listed records still exist (or what the filter matches now, against
  diagnosis's expected count); check the login doing the update may change the field; list the triggers and flows that
  fire on save; save the records' current values to the PC as the backup and send one sample record to Alfred.
- Sandbox rehearsal: create 3 TEST records like the sample (for a filter: 3 that match and 1 that doesn't); run the same
  operation and confirm each changed (and the 1 didn't); run the standard undo and confirm each is back; delete the TEST
  records.
- When the sandbox filter must differ, the Problem box shows both and a "Not rehearsed:" line, and this one approval
  accepts it.

**b. Production data operation page**: update, insert, upsert (by external Id), delete (to the recycle bin), undelete,
and a run across several objects.
- Before the write: the records still match the backup, the login can still write, the triggers and flows are unchanged.
- Write: Alex confirms the count in the terminal (anything else stops with nothing changed); the records are written.
- After the write: read each record back and confirm the goal and that nothing else changed; save the run's results to
  the PC and Alfred.
- Insert names its file of rows on the PC; the sample is one row to be created.
- Upsert shows the update and create split, one sample of each; the typed count is the total.
- Delete shows children deleted with the parent, links blanked and links blocking as knock-on counts, a sample with its
  child count, and the undo deadline (undelete within 15 days, the real date read by the pre-check).
- Undelete shows days remaining and a sample with who deleted it and when.
- A run across several objects lists each step with its count (a step can be marked "Pause before this"); the typed
  count is the total; any failed row stops before the next step; its undo in this version is backup only.

**c. Undo page**: "Approve this UNDO on PRODUCTION"; "up to N" records, because records edited since the run are
skipped and listed with who changed them and when, found at run time; the terminal asks for the exact count after skips.
After a stopped run it covers only what that run changed. After the undo deadline: no undo offered, the page says why,
no buttons. **An undo has no undo**: the page's undo line says "Undo: none. An undo has no undo." and **a further change
is a new request through diagnosis**, which the page says in the same place.

**d. Correction page**: the request's version goes up by one; the "Changed since you last approved" block; "This run
will:" lists only the checks the edit touches; then a "Still valid, not run again" list with each check's time.
Which edit reruns what (EDIT_RERUNS in runContract.js):

| Edit | Runs again |
|---|---|
| wording only, or what diagnosis allows | nothing: no page of its own; the next page carries the block |
| the value or the file | rehearsal |
| which field | rehearsal, the login check, the backup (Alex, s7) and the sample record (Alex, s8b) |
| which records | count, backup and sample; plus the rehearsal for a filter |
| the sandbox filter | rehearsal |
| the code | rehearsal and code review |
| the object or the operation | refused: a new request |

**e. States**, each read when the page opens or when Alex clicks "Check again", never on a timer:
- Desktop not running, or no extension: no Approve button, the reason, "Check again".
- Approved but not picked up: "Not started. Nothing ran." plus "Try again: resend this run", which resends the same
  unchanged run, with no new link from the chat. (Labelled apart from the extension's own post "Try again".)
- Checks expired: no Approve button; "Run the pre-check and rehearsal again", which is itself the approval, with its
  steps listed in full; once it has passed, the same page offers the data operation.
- "Check what happened" after an interrupted run, read only: Salesforce's job state, each record against the backup and
  the goal, any temporary code left in production; back to Alfred: the job state and three counts.

**f. Code review page** (Salesforce code only).
- One scroll. Cold review findings at the top: "Fixed by the CLI" and "For you"; each "for you" finding has an
  Acknowledge tick and an optional note.
- Inline diffs, not side by side. New files shown whole. Changed files with a few lines of context and a "Show the whole
  file" link. Each file header lists the problem labels that touch it.
- "Claude's note" boxes (pale orange, page only, never written into the code) above each change, supplied by the CLI
  with file, line range, problem label and text: one line for a new file, a real explanation for an edit to existing code.
- The status line names the commit and when it passed the rehearsal. A later commit voids the rehearsal and the review,
  the data operation link is refused, and the old page says "The code has changed since this review. A new review comes
  after the next rehearsal." with no buttons.
- One text box, "Your question or the change needed (sent to the thread)", required for either of two buttons: "Ask a
  question" (posts to the thread; the review stays open on the same commit; ticks kept) and "Not approved. Changes
  required.". Plus "I reviewed this code", greyed until every "for you" finding is acknowledged; it stays available after
  a question.

## 4. The contract (PROPOSAL)

For the design thread to reconcile with the data runs thread. The rules live in src/switchboard/runs/runContract.js
(pages and simulation) and, at B3, in the queue tool.

### 4.1 A run request (queue_switchboard_run_request)

| Field | What |
|---|---|
| id, version, corrected_at | set by the database |
| page | precheck, dataop, undo, correction, check |
| project_code, run_tag, client, headline | as today's links |
| orgs | [{alias, org_type production or sandbox, role target or rehearsal}] |
| problem | {label "P1a", sentence in diagnosis's words}, required |
| side_effects | diagnosis's words, required |
| diagnosis_allows | [sentences], or absent |
| allows | s28 (O2): {mode frozen or moving, kinds [{kind, limit (whole, 0 or more), reason}], integrations {allowed (boolean), reason}, failure_tolerance {rows (whole, 0 or more), reason}}, every key and nothing else, or absent (the data runs thread's module then applies the design's default); drawn under "Allowed"; a correction treats it as wording (256 c_words) |
| pretend | s28: {scenario: a name of 1 to 40 a-z, 0-9, hyphen, underscore}, only with simulation true; a pretend run (spec 15.2) |
| operation | {kind update, insert, upsert, delete, undelete or multi, object, field?, value?, file?, external_id?, steps?[{object, kind, count, pause_before}]}; "What changes" is built from it (whatChanges) |
| selected_by | {kind ids or filter, text, sandbox_text?, not_rehearsed?} |
| counts | {expected, total, update?, create?, children?, links_blanked?, links_blocking?, undo_up_to?, skipped?} |
| sample | {records: one record, or for an upsert two (one to update, one to create), each {role update, create or record, fields [{name, now, after}], child_count?, deleted_by?, deleted_at?, days_left?}} on dataop and undo only; held in Alfred (part 7), never in the request the chat sees |
| undo | {level standard, backup_only or none, mechanics, deadline?} |
| evidence | [{check, org, passed_at, voided?}]; valid_until is computed from it (validUntil), never sent |
| phases | [{name, state passed, waiting or not_started, at}] |
| kept | {sandbox_test_data?, temp_code_in_production?} |
| changed | {edit_kind (EDIT_RERUNS), from_version, reason, items [{what, old, new}]}; still_valid [{check, passed_at}] |
| steps | [{code, count?, pause_before?, object?, kind?}]; each code maps to one fixed statement, group and org (STEPS); an org sent that differs is refused; a multi-object run's write_step entries must match operation.steps in order; a correction's steps must be within what its edit reruns (rerunSteps, CHECK_STEPS: evidence uses the same check names) |
| details | {run_folder, hashes [{name, sha256}], queries [{label, soql}], added_ids?}; s28 (O17): an Id list (selected_by.kind ids) carries exactly one query labelled `records`, the query that lists the Ids |
| code | {commit, rehearsed_at} when the run carries code |

Refused before any link (requestProblems), each refusal saying what to add: a missing problem label or sentence, missing
side_effects, unknown step codes or steps from another page, a sample on a pre-check, a correction of the object or
operation ("needs a new request through diagnosis"), a correction page for a wording or allowance edit (it has no
page), and a simulation mark from the real source.

### 4.2 Step codes and their statements

Production pre-check: count_listed, count_filter, login_can_change, list_automation, save_backup. Sandbox rehearsal:
create_test, rehearse_operation, rehearse_undo, delete_test. Before the write: still_match_backup, login_can_write,
automation_unchanged, skip_edited (undo). Write: type_count, write, write_step (one per object, with "Pause before this").
After the write: read_back, save_results. What happened (check page): job_state, compare_records, find_temp_code. The
statements are in STEPS; "The run stops at the first step that fails." follows the list.

### 4.3 A code review (queue_switchboard_code_review)

{request_id, repo, commit, base_commit, rehearsed_at, files [{path, status new, modified or deleted, old_text?,
new_text?, problem_labels[]}], findings {fixed_by_cli [{id, text, file?, lines?}], for_you [{id, text, file?, lines?}]},
notes [{file, start_line, end_line, problem_label, text}]}. The whole old and new text of each file arrives, so new
files show whole and "Show the whole file" needs nothing more. Refused (codeReviewProblems): a bad commit, a file
without its text, duplicate finding ids, a note outside its file. At A6 a note must also sit on changed lines.

### 4.4 Result lines (today's shape: word, id, outcome, text capped at 200 characters)

| Event | Line |
|---|---|
| Approve | `run <link id>`; the helper later posts `run <link id> done: PASS`, `done: FAIL` or `failed` (data runs and plumbing). Every line uses the link id, also for a resent run, so the chat follows one id per page; the helper action carries it as payload.link_id (part 2) |
| Approve on a correction page (its reruns, s12b) | `run <link id> reruns` |
| Don't run | `run <link id> cancelled[: <reason>]` |
| Try again: resend this run | `run <link id> resent` |
| Check what happened | `check <link id> done: job <state>; <a> at goal, <b> at backup, <c> neither` |
| I reviewed this code | `review <link id> reviewed` |
| Ask a question | `review <link id> question: <text>` (first 200 characters; the full text, up to 1000, is kept on the review) |
| Not approved. Changes required. | `review <link id> changes required: <text>` (as above) |
| Simulation | `SIMULATION run …`: shown to copy; a plain simulation's is never marked or posted. A pretend run's (s28) lines are marked and post at the click (Approve, reruns, resent, cancelled), and its later lines post on a tile tap, each starting SIMULATION |

Until the extension's POST_LINE learns these (plumbing), the page shows the line to copy, as ResultLine does today.

### 4.3a The code review page as built (A6, s7)

- **jsdiff** (`diff`) pinned at exactly 5.2.0. codeDiff.js turns its diffLines output into numbered rows (added,
  removed, unchanged) and hunks with 3 lines of context; CodeReviewPage.jsx draws them itself, inline, never side by
  side. A missing final newline never shows the last line as changed.
- **Review fields added to 4.3:** project_code, headline, simulation (sample data only), superseded_by (the newer
  commit; the page shows "The code has changed since this review. A new review comes after the next rehearsal." and
  no buttons), acknowledged {finding id: {note}} (ticks and notes kept across visits and questions).
- **Refused** (codeReviewProblems), added at A6: a note whose lines aren't changed lines (an added line, or the new line
  a removal sits before); a note on a new file that isn't one line; a note whose problem label isn't one of its file's
  labels; a superseded_by that isn't a commit hash. A refused review shows "This review can't be shown" and no
  buttons.
- **Notes** sit directly above the change they explain, in both views: above its removed lines when a line was replaced
  or deleted (noteAnchor), never between the removed and the added lines. A removal at the very end of a file counts
  on the file's last line.
- **A refused review** shows only its headline and why: no findings, no code, no buttons, no red bar.
- **Ticks and notes** go with every answer (question, changes, reviewed), so the real source keeps them on the review;
  they are locked while a click waits on the desktop. After "I reviewed" or "Changes required" the outcome panel takes
  focus and is announced.
- **Desktop:** "I reviewed this code" and the red bar come from one value and need the desktop ready, asked at page
  open, on Check again and again at the click; otherwise the "Desktop not ready" section stands in. "Ask a question"
  and "Not approved. Changes required." don't need it: their line is shown to copy until POST_LINE learns it.
- **Result lines** as 4.4: the line carries the first 200 characters (lineText), the source receives the full text (up
  to 1000).
- Scenarios: review-logic-rerun (two new files), review-code-fix (one class, two places, P1a and P3),
  review-superseded, review-all-acknowledged, on the same /run-sim/:scenario route.

### 4.3b Fixes from Alex's testing (A7, s8)

- **Closed undo:** "Undo: not offered, the deadline has passed." replaces the waiting "Undo" phase in the status line
  (s8b), and "This run will:" and the "Undo: none…" line are left out, so the page has one "Undo:" line.
- **New file notes** (s8b): always at the very top of the file, above line 1, whatever line range they name; the
  label keeps the range ("line 2").
- **An undo's login check** names what the undo does: a delete's undo "Confirm the login can still restore Gift
  records."; an insert's (or undelete's) undo deletes; an upsert's "delete and update"; an update's undo updates the
  same field.
- **A used link:** the phase that was waiting reads "running, picked up <time>", "finished, <time>" or, with a
  failure_reason, "stopped, <time>", from the stored run. The phase keeps its state (data-live carries the word).
- **Check what happened** shows no "Checks valid until" or "nothing expires" line.
- **Corrections:** one scenario per edit kind (field, value, records by Id list and by filter, sandbox filter, code),
  each built from EDIT_RERUNS: its steps are rerunSteps(kind) with the count step that fits the selection, its
  rerun checks' evidence voided, "Still valid" the rest. A correction's banners and Approve label name only the orgs
  its steps run on (a value, sandbox filter or code edit: "Approve this run on SANDBOX").
- **Code review page:** the full window width with today's side margins (run pages keep max-w-3xl). Code never
  wraps; a long line scrolls only its own file's code box (a size container), and notes inside it stay in view at
  the left, never wider than the box. Line numbers and "N unchanged lines" use the readable muted text colour. A new
  file's notes sit at the top, above line 1. A note reads "line 2" or "lines 9-11". On a superseded review only, the
  ticks and notes are visibly locked (greyed, dashed, not-allowed, "locked: this review is superseded"); an open
  review's disabled note boxes just dim. A refused review is drawn at the run pages' width.
- **Result lines:** text cut to 200 characters ends with "…", within the 200.

### 4.5 Agreed with plumbing (s5, 2026-11-23)

1. **Not started.** "Not started. Nothing ran." shows when switchboard_runs.failure_reason is 'expired_not_picked_up'
   (column name to be confirmed by plumbing). Until plumbing marks it, the page also works it out at page load from the
   stored times (consumed, never picked up, approved over 15 minutes ago). "Try again: resend this run" works in both
   states.
2. **Resend.** switchboard_retry_run fails the stale action in the same database step that creates the resend (a B1
   item). Plumbing's pickup keeps refusing anything older than 15 minutes, as the backstop.
3. **One id.** A resend keeps the same link id (payload.link_id); every result line for that run uses the link id.
4. **Several lines per id.** One link id can post several result lines (failed, resent, done); a lookup by link id
   takes the newest action.
5. **Cancel note.** `run <id> cancelled: <reason>` carries the cancel note, capped at 200 characters.
6. **Lost reply.** A pickup retried after a lost reply returns the same action (plumbing's side).

### 4.6 Fields added at A4

- operation.days_left (undelete): days before Salesforce empties the recycle bin, read by the pre-check; the Problem box
  shows it as "Recycle bin".
- operation.object_label (A2, single-object runs): the object as people say it ("Gift"), used by the login step and the
  count sentence; the API name when absent.
- operation.steps[].label_plural (multi-object runs): each object in the plural ("Accounts"), used by the login step,
  the write steps, the Count and the count sentence; the API name when absent.
- Refused before any link, added at A4: an undo page without undo_of's run_tag, a readable deadline and
  deadline_reason (and a page with no readable deadline shows as closed); an upsert whose update and create don't add
  up to the total typed; a multi-object run whose step counts don't add up to it; a delete without undo.deadline; an
  undelete without operation.days_left; skip_edited anywhere but the undo page.
- The undo page's "What changes" describes the undo ("Puts back up to N records of X from the backup of run …"). Once
  closed, its production banner reads "Nothing changes: no undo is offered.", and the count sentence, "After you
  approve", the desktop line and "Undo possible until" are not shown.
- undo_of (undo page, required): {run_tag, stopped?, changed?, deadline?, deadline_reason?, request_id? (s27, s28: the
  data operation's request id, a lower-case uuid; the queue checks it is the caller's own, 256)}; deadline and its reason
  only for a delete's undo (part 4.7 supersedes the rest of this entry). After a stopped run the page
  says the undo covers only the `changed` records; after `deadline` (checked at page open and at the click) the page
  says "No undo is offered: <deadline_reason>. A further change is a new request through diagnosis." and shows no
  buttons, no red bar and no desktop section.
- sample.records[].role labels an upsert's two samples "To update" and "To create" (and an insert's row "To create").
- Focus: when the "Desktop not ready" section appears after a click, focus moves to "Check again"; when a check
  succeeds, to the Approve button. Not at page open, so the page opens at its top.

### 4.7 Decided and added at s6 (A5)

- **An undo has no 24-hour expiry** (Alex): only its own undo deadline. The undo page shows no "Checks valid until"
  and is never "checks expired" (pageExpired).
- **Only a delete's undo has a deadline** (the 15-day recycle bin): undo_of.deadline and deadline_reason are required
  for it and refused for any other undo. An update's undo restores from the backup on the PC and never closes, so it
  shows no "Undo possible until". A delete's undo writes "Restore up to N records from the recycle bin."
- **A stopped run's undo** is selected as "The N records the stopped run changed."
- **The first "Before the write" step** (still_match_backup) depends on the operation, with the request's counts:
  update and delete "Confirm the records still match the backup."; insert and multi-object "Confirm none of the rows
  already exists."; upsert "Confirm the N records to update still match the backup, and the M to create still don't
  exist."; undelete "Confirm the N records are still in the recycle bin."
- **A multi-object run's undo line** is always "Undo: backup only. The Ids of everything created are saved on your PC.
  Undoing across several objects isn't in this version."
- **One action per page.** A page offers at most one action, and the red bar goes with it (one value): Approve; once
  the checks have expired, "Run the pre-check and rehearsal again" (its own approval, with its eight steps listed in
  full beneath it); after a run that was not started, "Try again: resend this run" (result line `run <link id>
  resent`). Each asks the desktop at the click, and the "Desktop not ready" section stands in for any of them.
- **The stored run** comes with the page (B2): {consumed_at, picked_up_at, finished_at, failure_reason}. Not started
  (part 4.5, notStarted): failure_reason 'expired_not_picked_up', or consumed, never picked up, over 15 minutes ago.
  Approved under 15 minutes ago and not picked up: "Waiting for the desktop helper", no buttons.
- **Correction page:** changed.still_valid [{check, passed_at}] lists "Still valid, not run again" after "This run
  will:". A wording or allowance edit carries changed on the next page, which shows only the block.
- **Check what happened:** interrupted {run_tag, at, where} is required and shown as "Interrupted" in the Problem box;
  "What changes" reads "Nothing: this page only reads."; no sample, no undo line; the button reads "Check what
  happened on PRODUCTION". A phase can be "interrupted".
- **After the rerun passed** the phase reads "passed (run again)" (phases[].rerun) and the page offers the data
  operation as usual.
- **A rerun already asked for** (rerun_at set, evidence still expired): "Pre-check and rehearsal asked for again", no
  button, no expired note; a second rerun isn't offered (part 5). The rerun's result line is plain `run <link id>`.
- **In rerun mode** the banners and "After you approve" describe the pre-check and rehearsal, not the write. A
  dataop request whose checks may expire carries its rehearsal org, so the rerun can rehearse (B3 to enforce).
- **A used link** (picked up or finished): a panel "Picked up …, running", "Finished …" or, with a failure_reason,
  "Stopped …", and no buttons; the status line as in 4.3b.
- **Not started with the checks expired** (decided by Alex, s6b): a link whose run failed as 'expired_not_picked_up'
  counts as unused for the rerun ("Run the pre-check and rehearsal again"), so it is no dead end. The page keeps the
  not-started panel, says it can't be resent and that the link counts as unused, and offers the rerun; once the
  rerun passes, the page offers the data operation (scenario not-started-expired). The stored run that comes with
  the page is still the old one: a rerun_at later than its consumed_at supersedes it, so the page shows the
  rerun-waiting state while the evidence is still expired, and the data operation once it passes (never Try again). switchboard_consume_run_link's
  rerun mode (part 5) accepts such a link at B1.
- **Correction scenarios** (decided by Alex, s6b): only the field edit exists now; value, records, sandbox filter and
  code are added in A7.
- **The undo page's triggers-and-flows step** (agreed with the hub, s6b): "Confirm the triggers and flows are the same
  as when the run was recorded. If they differ, the undo stops with nothing changed."
- **Render test** (s6b): simulation.test.js renders every scenario through /run-sim/:scenario, with the desktop ready
  and not ready, and fails on any render error or logged error.
- **Correction**: "After you approve" names only what its steps do; when version and changed.from_version are both
  sent, the version must be one up. "Selected by" for a stopped run's undo is built ("The N records the stopped run
  changed."), never typed.
- 4.1 additions: phases[].state also interrupted, phases[].rerun, rerun_at, undo_of, interrupted, and the stored run
  {consumed_at, picked_up_at, finished_at, failure_reason} that comes with the page, not in the request.

## 5. Link rules

Their own table and functions; today's link machinery is untouched. Every check is made against now() at the moment
of a page open or a click; nothing runs on a clock.

- **Table** switchboard_run_links: token hash, request_id, request_version, page, fingerprint, used_at, rerun_at,
  voided_at, void_reason. Validity is read live from the request's evidence that hasn't been voided, never copied onto the link.
- **No 30-minute clock.** A link not yet approved has no clock of its own. A pre-check link, with no evidence yet, has
  no expiry: it dies only on use or correction (Q2).
- **Corrected.** switchboard_correct_run_request raises the version, voids the evidence the edit kind reruns
  (EDIT_RERUNS) and voids the request's live links, in one transaction. It refuses an object or operation edit. A
  wording or allowance edit voids nothing and gets no page; the next page carries the block. Consume also requires
  link.request_version = request.version.
- **Expired** (valid_until <= now()): preview still opens and shows no Approve, only "Run the pre-check and rehearsal
  again". That click is its own approval, through switchboard_consume_run_link in rerun mode: allowed only while the
  checks are expired, the link unused (a link whose run failed as 'expired_not_picked_up' counts as unused: part 4.7)
  and the version unchanged, it sets rerun_at (not used_at) and hands the pre-check
  to the helper. Once the pre-check passes, the evidence is new and valid, so the same link, still unused, offers the
  data operation, whose consume sets used_at as usual. A second rerun is refused while one is waiting or running.
- **Used.** Consume is one atomic update where used_at and voided_at are null, the version matches, the checks are
  valid and the fingerprint matches, as switchboard_consume_link does today.
- **Code changed.** A newer commit is a correction of kind code: it voids the links and marks the review superseded.
  The data operation consume also requires the request's commit to equal the reviewed and the rehearsed commit.
- **One path per project (Q10).** Consume refuses, by a read only, while one of today's links or a run is live for the
  same project code. Today's issue_link is not changed and doesn't see these links.
- **Restart.** switchboard_retry_run, with Alex's JWT, resends the same run (same payload and fingerprint) only when the
  last approval was not started, the version is unchanged and the checks are valid, and under the same one-path rule
  (Q10) as consume. "Not started" is read at page open
  or Check again: failure_reason 'expired_not_picked_up', or consumed, never picked up, approved over 15 minutes ago
  (agreed with plumbing: part 4.5). The retry fails the stale action in the same step that creates the resend.
- **Hand-off.** Consume creates the helper action of plumbing's new kind (part 2).
- **Where.** A new Edge Function, switchboard-run-pages, so today's runner is never redeployed for this.

## 6. The desktop check

- At page open, on every "Check again", and once more at the Approve click before consuming (Q9): the page posts one
  window message {type: "switchboard-desktop-check", id} and waits once, 2 seconds, for one reply
  {type: "switchboard-desktop-state", id, extension_version, panel, helper} (Q6). Never repeated by itself.
- **Running**: "Desktop ready: Switchboard panel and helper running (checked when this page opened)"; after a Check
  again the bracket reads "(checked just now)". Approve shown.
- **The check at the Approve click fails**: nothing is consumed and nothing runs; Approve and the red bar go, and the
  page shows that answer's state below with "Check again".
- **Not running**: no Approve and no red bar; "Start Switchboard on your desktop", naming the panel, the helper or both;
  "Check again".
- **No extension** (no reply and no extension mark on the page; a phone, another browser): no Approve and no red bar;
  "Approve from Chrome on your desktop"; "Check again".
- **No answer** (mark present, no reply): no Approve and no red bar; "The Alfred extension didn't answer. Reload it,
  then Check again."; "Check again".
- **The "Desktop not ready" section** (s4b). When the desktop isn't ready for any reason (both down, panel only,
  helper only, no extension, no answer, or the check failing at the Approve click), one section stands in place of the
  Approve button, above "Don't run" and its reason box: a pale red background with a red outline (red means a problem;
  orange stays the production warning); a bold heading "Desktop not ready"; the reason sentence with its fix and its
  "(checked …)" ending, for example "The Switchboard panel and the helper aren't running. Start Switchboard on your
  desktop. (checked when this page opened)"; then "Check again", aligned left, in the primary BUTTON style. While a
  Check again is in flight the section stays, reading "Checking the desktop…" with the button disabled. When the
  desktop is ready, the plain "Desktop ready…" line stays in its place after "This run will:", and Approve is shown.
  Once the run is sent or not run, or the page offers no action (a closed undo, a used link, a rerun already asked
  for), there is no section; the plain line shows the answer without its fix sentence. With the checks expired the
  section stands in for the rerun (part 4.7). The reason line is a status region, so a screen
  reader announces each new answer.
- **Made-up answers** until plumbing ships: a simulation scenario's `desktop=` list (for example
  `desktop=no_extension,running`) gives the answers in order, one per ask. Locally the extension doesn't inject at all
  (http, and /run-sim/ isn't /approve/), so the check is simulation only.

## 7. The sample record

- **Stored** in switchboard_run_samples: one row per request, one record (two for an upsert: one to update, one to
  create), expires_at = the checks' valid_until, with a
  check that expires_at <= created_at + 24 hours. Written only by the pre-check run's result, through
  switchboard_store_run_sample (data runs and plumbing call it).
- **Deleted** when the run finishes (switchboard_drop_run_sample); when something reads it after expires_at (the
  preview deletes it and shows none); and as a backstop by one added delete in switchboard_prune_sf_results, the
  existing every-minute cron job that already deletes expired Salesforce read rows. Lazy deletion alone would leave
  client data in Alfred if nobody read again; that job is where client rows are already guaranteed to go, and it adds
  no timer. It is a shared function: the change is one statement, claimed at B1.
- **Read** only by the page, with Alex's JWT. No MCP tool reads it (Q4).

## 8. The simulation

- Every page reads through a source: the real one (switchboard-run-pages) or the simulated one (simulation.js), which
  has no Supabase client and makes no network call.
- RunShell draws the SIMULATION strip from the source's kind, not from the data, so a sample can't drop it. It fails
  closed: the strip shows unless the source's kind is exactly 'real'. The red bar follows RunShell's approvable prop;
  from A2, RunPage sets it from the same value that draws the Approve button. The real
  source refuses anything marked simulation. The database (B1, Q7, part 10a) accepts a request marked simulation and
  spends its link, but never makes a helper action, a run or a sample for it. s28: a pretend request (simulation and
  request.pretend, 256) is the one exception: consume makes its sf_run, and its made-up evidence, sample and outcome
  are kept on it; its page is marked as a real one is (14.7).
- Scenarios cover every page and state: pre-check (ids, filter, a different sandbox filter); data operation update,
  insert, upsert, delete, undelete and multi-object; undo (normal, after a stopped run, past the deadline); correction
  (each edit kind); not started; checks expired; check what happened; code review (open, superseded); and the desktop
  answers.
- The route /run-sim/:scenario is mounted only when NODE_ENV !== 'production' (as /approve-fixture is), so a build has
  none (Q7). Phase A mounts no live route; /run/:token and /review/:token arrive at B4. Simulated pages carry
  data-switchboard-kind="simulation" and never a run-id mark.

## 9. The code review, recorded

- The diff: the `diff` package (jsdiff) at an exact version (Q3), rendered inline by our own code: hunks with 3 lines of
  context, and the same call with full context for "Show the whole file".
- switchboard_code_reviews: request_id, commit, payload, status (open, question, changes_required, reviewed,
  superseded), decision_text, decided_at, acks {finding_id: {acked_at, note}}.
- Ticks and notes are saved when Alex ticks or leaves a note (his action, not a timer). "I reviewed this code" is refused
  in the database unless every for_you id is acknowledged and the commit is the request's current one. A newer commit
  sets superseded.
- The review is a link page like the others (page code_review); "Ask a question" doesn't use the link up.

## 10. Database items, each with its step

All at Phase B; Phase A has none. Each is claimed at its step after gitsync and the drift check, never before.

| Item | Step |
|---|---|
| db:table:switchboard_run_requests, switchboard_run_links, switchboard_run_samples, switchboard_code_reviews | B1 |
| db:fn:switchboard_queue_run_request, switchboard_correct_run_request, switchboard_issue_run_link, switchboard_run_preview, switchboard_consume_run_link, switchboard_cancel_run_link, switchboard_retry_run, switchboard_record_code_review, switchboard_store_run_sample, switchboard_drop_run_sample | B1 |
| db:fn:switchboard_prune_sf_results (one added delete) | B1 |
| db:table:switchboard_actions (insert through plumbing's kind) | B1 |
| db:deploy | B2 and B3 |

### 10a. B1 as drafted (s10, 2026-11-23)

**Progress (s10b):** the draft is supabase/migrations/250_run_pages.sql (the _pending_ file with its header renumbered,
nothing else changed; the _pending_ file is deleted), queued as action 9f97e4f0-7206-4b38-8155-2bd5a48d2af3.
**250 is live (s10c):** applied by run 7b3d9c6f-cd30-4f9b-b8f8-1d5228aa31bb at 14:49 on 2026-11-23; its last statement
returned CONFORMANT, 123 tables. The tests are queued with --test: 1_verify.sql as action
ba3158d1-a9f6-492d-9f70-2f4c9089be05 and 2_failure_test.sql as action 5570a7b6-7fd1-4dab-ad8e-2b8275a1adec; both must
say all_passed (1_verify conformant). A fix now is a new follow-up migration, never an edit of 250.
**Results (s10d):** 1_verify passed 69 of 69, CONFORMANT (run 10e1cc34-87e8-44d8-9056-40dcd3db952b). 2_failure_test
passed 61 of 62 (run e0ed0259-4bb3-44a7-adfc-5842946be2db); read_deleted_the_sample failed through a test bug, not the
migration: its NOT EXISTS ran in the same statement as the switchboard_run_preview call that deleted the sample, on
that statement's earlier snapshot. The preview now runs in its own statement; nothing else in the test changed.
Requeued as action a1b57bfc-6aa1-46f8-9b05-a03e033faae1.

**Drift check** (main through f0cd169: 247_pickup_expiry.sql, 248_sf_run.sql, switchboard-runner): matches plumbing's
summary. sf_run is inserted by a security definer function or the service role; the guard stores it consumed with
link_hash, link_expires_at and link_used_at null and created_at capped at now() (approval time = created_at).
switchboard_actions_sf_run_payload needs a JSON object with link_id a lower-case uuid; switchboard_actions_sf_run_click
and switchboard_needs_click keep needs_click true. switchboard_queue_helper refuses sf_run, and authenticated has no
insert on switchboard_actions. switchboard_pickup_helper(p_user, p_kinds default null, p_pickup_id default null) hands
it out only when sf_run is named, within 15 minutes of created_at; past that either pickup fails it (consumed to
failed) with switchboard_runs.failure_reason 'expired_not_picked_up' (the column name is confirmed).
switchboard_pickup_git(p_user, p_pickup_id default null). Nothing else on main touches this step's tables or functions.

**Decisions in the draft** (supabase/migrations/_pending_sb3_pages-h6v_run_pages.sql):
- No B1 function calls a pickup function; consume and retry insert the sf_run directly, and the guard does the rest.
  switchboard_actions is not altered (no index, no check), so db:table:switchboard_actions is not claimed.
- **Payload is {link_id} only.** The link records which action is the approval (action_id) and which the rerun
  (rerun_action_id), so the helper (data runs) reads what to run from the link id.
- **The link rules are database checks** in switchboard_consume_run_link: caller's link, not voided, unused
  (approve), request at the link's version, fingerprint = switchboard_fingerprint(request + version) as the page showed,
  checks within 24 hours of the oldest evidence not voided (never for an undo), a data operation has evidence, a
  delete's undo before its deadline, p_count = the request's total_count (dataop, undo), code rehearsed and reviewed at
  its commit, p_desktop {answer: running, panel: true, helper: true} (stored on the link), and Q10 by a read.
- **"The typed count"** at approval is p_count, the count the page showed and Alex approved; it must equal the
  request's count. The count Alex types in the terminal is checked by the data runs thread.
- **Simulation (Q7):** queued with simulation true, its link is spent by consume, but no sf_run action or run is ever
  made, so switchboard_actions and switchboard_runs never see it; it can't hold a sample.
- **Rerun:** only on expired checks; refused while a rerun waits (no check has passed since rerun_at). On a link
  whose approval never started (s6b) the rerun fails that stale action and makes the link unused again, so the same
  link approves the data operation once the rerun passes.
- **Retry** fails a still-consumed stale action (consumed to failed, with its failed run) and inserts the same payload
  again in one statement block; the link's action_id (or rerun_action_id) moves to the new action.
- **Corrections:** a wording or allowance edit keeps the version (live links stay live; the page reloads as the
  fingerprint changed); every other edit raises the version, makes the page a correction, voids its rerun evidence and
  the live links, and a code edit supersedes older reviews, in one transaction.
- **One live link per request**, version and review: issue refuses another until it is used or cancelled.
- **Not in B1, for B2:** the evidence (the pre-check's passed checks) and Alex's code review answers (reviewed,
  question, changes required, acks) are written by switchboard-run-pages with the service role; no function for them.
- Samples are registered not audited (no audit copy outlives the 24 hours) and hidden from MCP reads (Q4).

**After the cold review (s10):**
- **Evidence never comes from the chat:** queue and correct refuse an evidence key; only the service role (B2) writes
  it. A data operation's approval needs every pre-check check (count, login, automation, backup, rehearsal) passed and
  not voided, and refuses any check dated in the future. Code: the rehearsal evidence must carry the commit, and a
  review at that commit must say reviewed (code.rehearsed_at from the chat proves nothing).
- **A request version is approved once:** issue refuses a new run link, and consume a second link, once a run link of
  that version was used (s6b's freed link excepted).
- **Q10 under a lock:** consume and retry take the same advisory lock as switchboard_issue_link (227) before the read,
  and count a today's-kind action live from coalesce(link_used_at, created_at), as the pickup does. Only this link's own
  stuck action is left out.
- **Locks in one order:** consume and retry lock the request, then the link, as correct does, so they never deadlock.
- **A stale action fails once:** only while still consumed and unpicked, and its failed run is written only then.
- **Rerun waiting** means the last rerun's action is approved and unfinished (picked up, or within its 15 minutes); a
  rerun that finished, passed or failed, leaves the way open.
- **Corrections** never change operation.kind or operation.object, whatever kind is named; a wording or allowance
  edit may change only the headline, side effects, problem wording and what diagnosis allows. A correction keeps
  base_page (the page it was queued as); B2 sets page back to it once the reruns pass, and the write's checks apply
  only on a dataop or undo page.
- **Q4 held in the database:** a restrictive policy closes switchboard_run_samples to direct reads by any signed-in
  session; only switchboard_run_preview (security definer) returns a sample. Links are not audited, so no token hash
  reaches the audit log.
- **Code review answers:** switchboard_code_reviews.answers keeps each answer's full text (up to 1000 characters) with
  its kind (reviewed, question, changes_required); a question keeps the status open (B2 writes them).

### 10b. B2 as built (s11, 2026-11-24): switchboard-run-pages

- **Deployed** (project zuqjyfqnvhddnchhpbcz) with verify_jwt = false in config.toml: the helper's /evidence and /sample
  carry x-switchboard-pickup-key and no JWT; every page route checks Alex's JWT itself (auth.getUser, and the user must
  be CLIPBOARD_USER_ID). Smoke test after the deploy: POST /preview with no JWT and with a made-up JWT, and /evidence with
  no key, each 401 {"ok":false,"error":"unauthorized"}; an unknown route 404.
- **Alex's routes** (POST, CORS): /preview {token}, /approve {token, fingerprint, desktop, count}, /rerun {token,
  fingerprint, desktop}, /resend {token, fingerprint, desktop}, /cancel {token, reason?}, /review {token, answer:
  reviewed|question|changes_required, text?, acks, desktop?}. Each calls the 250 function with a client built from his
  JWT; the database's refusal text comes back unchanged (status from its code: 28000 401, P0002 404, 23514/22023 400,
  else 409). Each reply carries "line", the result line of 4.4; a simulation's is "SIMULATION "-prefixed and carries
  the link's uuid (the "sim-" ids are the page simulation's only). The cancel note is one line, cut to 200 with "…".
- **The service role**, only for what 250 reserves for it, each read narrowed to CLIPBOARD_USER_ID:
  - /evidence {link_id} records the passed checks of the link's finished pre-check run (the approval on a pre-check or
    correction page, else the rerun) from that run's own switchboard_runs row: result {ok: true, pass: true, checks:
    [{check, org, commit?}]} with passed_at = finished_at and run_id (proposal for the data runs thread: the helper's
    /result for an sf_run carries checks). Nothing but link_id is read from the body. Refused for a simulation, a voided
    link, a link for an older version, and a run finished before the last correction; recorded once per run; older
    entries for the same checks stay, voided. A correction returns to base_page once every check it voided is in use
    again (and, for a data operation, every write check); the request's page key follows, so its fingerprint changes
    and an open page previews again. The write happens only if the request is unchanged since read (updated_at).
  - /sample {link_id, sample} calls switchboard_store_run_sample for the link's request.
  - /review writes the answer (found first through switchboard_run_preview with his JWT): refused when superseded,
    answered, or through a voided or no-longer-current link; "reviewed" needs every For-you finding acknowledged and the
    desktop ready; the full text (up to 1000) is appended to answers, acks merged; a question keeps it open; written
    only if the review is unchanged since read.
- **Superseded by 10c (s12, s12b):** /evidence and /sample and the pickup-key handling are removed; the evidence write
  is the database function switchboard_record_run_evidence, called by the runner. The gap below is closed by migration
  251, and a pre-check's checks reach its data operation through pre_check_request_id (10c). The redeploy without the
  helper routes was done at s12e. /approve's line for a correction's Approve (as_rerun) is `run <id> reruns`;
  /rerun and a write keep `run <id>`.
- **Live (s12e, 2026-11-24):** 251 applied (action b32ebcc8-313e-418a-b85b-d88780f69dc2, run
  80ed01f1-6c26-454d-8d7d-d376d4e0b42d, 21 statements, CONFORMANT, 123 tables); the first queue of it (170f9522) never
  ran. switchboard-run-pages redeployed without the helper routes; smoke test: /preview with no JWT 401
  {"ok":false,"error":"unauthorized"}, /evidence and /sample 404. 3_followup_test.sql queued with --test (action
  566672f2-7d2d-4ecc-99c5-0b8b9319b502); its result is still to read.
- **Was open, for a follow-up migration (found by B2's cold review, s11):** a correction page's Approve sets the link's
  used_at, so once /evidence returns the request to its base page that link is "already used", and
  switchboard_issue_run_link refuses a new run link for the same version: the corrected data operation can't be
  approved. Proposed fix: a correction page's approval records like a rerun (rerun_at, rerun_action_id, the s6b
  pattern) so the link stays unused, and /evidence reads rerun_action_id for a correction. Also to confirm: how a
  pre-check request's passed checks reach its data operation request (today they land on the pre-check request).

### 10c. The follow-up (s12): the correction gap closed, and the evidence in the database

- **Alex's option A (s12):** the desktop helper talks only to switchboard-runner, never to switchboard-run-pages. The
  runner takes the check results and the sample from the helper's result and writes them by calling database
  functions with the service role. switchboard-run-pages loses /evidence, /sample and its pickup-key handling; its six
  page routes are unchanged, and its service role now only writes the code review answers.
- **The gap (10b) closed:** switchboard_consume_run_link is replaced so a correction page's Approve is recorded like a
  rerun (rerun_at, rerun_action_id; reply as_rerun: true). The link stays unused; a second correction Approve is refused
  while the first is approved and unfinished (picked up, or within its 15 minutes), and allowed again after it
  finished. Once the reruns' evidence is in and the request is back on its base page, the same link approves the write
  under every 250 rule (fresh checks, count, desktop, Q10, a reloaded fingerprint). Every other 250 rule is unchanged.
- **For plumbing (the runner):** `switchboard_record_run_evidence(p_run_id uuid) returns jsonb`, service role only
  (revoked from public, anon and authenticated). Call it after storing a run page pre-check's result on its
  switchboard_runs row (finished_at set), with that run's id. It reads only that row: result `{ok: true, pass: true,
  checks: [{check, org, commit?}]}` (check one of count, login, automation, backup, sample, rehearsal; org production
  or sandbox; commit a hex hash, rehearsal only in practice), passed_at = finished_at. It refuses a run that hasn't
  finished or didn't pass, a malformed check, a simulation, a voided link or one for an older version, a run that
  finished before the last correction, and any run that isn't the link's pre-check (its approval on a pre-check page,
  or its rerun, which a correction page's Approve now is); a data operation's own run is never evidence. It records a
  run once (a repeat returns already: true), keeps older entries for the same checks voided, and returns a correction
  to its base page once every voided check is in use again (and every write check, for a data operation). Returns
  `{recorded, already, request_id, page}`.
- **The sample:** `switchboard_store_run_sample(p_request_id uuid, p_sample jsonb)` (250) needs no change for the runner:
  it is service role only, and the runner finds p_request_id from the action's payload.link_id
  (switchboard_run_links.request_id). The sample is `{records: [one record, or two for an upsert]}`, stored only against
  valid evidence, so the runner records the evidence first.
- **After the cold review (s12):** only a write's correction (base page dataop or undo) is recorded like a rerun; a
  pre-check's correction Approve spends the link as in 250, and its run (action_id) is accepted as evidence. A
  simulation's Approve always spends its link. switchboard_cancel_run_link is replaced: Don't run is refused while the
  link's rerun (a write's correction or a "Run the pre-check and rehearsal again") is approved and unfinished. The
  evidence function refuses a result naming a check twice, and a run older than the evidence already in use for one of
  its checks (an older run never replaces newer evidence).
- **Notes for plumbing:** record the evidence (switchboard_record_run_evidence) before, or in the same transaction as,
  moving the rerun action out of consumed: a second correction Approve can only come once it has left consumed, and it
  moves rerun_action_id, after which the first run is no longer this link's rerun. A pre-check's result must name every
  check the correction reran (a records edit reruns count, backup and sample), or the request stays a correction.
- **Decided (Alex, s12b): the pre-check's checks reach the data operation (option A).** The chat queues a production
  data operation with **`pre_check_request_id`**: the id of the Pre-check and Rehearsal request whose checks passed.
  switchboard_queue_run_request (replaced in 251) copies that request's checks in use onto the new request, server-side;
  the chat still never supplies evidence (an `evidence` key is refused, with or without the id). Its reply adds
  `copied_checks`. The rules:
  - Copied checks keep the time they first passed (and their org, run_id, commit), plus `copied_from`: nothing resets,
    and the 24 hours count from the oldest in use. A copy over 24 hours old is accepted but can't be approved; its page
    offers the rerun.
  - Copied only when the data operation matches what the pre-check checked, by the correction table (3.2 d): the
    object, the operation kind, the records or filter (selected_by without sandbox_text and not_rehearsed), the count
    (the write's count is the pre-check's counts.total, else its expected, which it must have; expected and the other
    counts equal), the field, the value, the file, the operation's other details
    (external id, steps), the sandbox filter, the code commit and the target org. Wording, side effects and what
    diagnosis allows may differ. Otherwise refused, naming every mismatch ("differs from what its pre-check checked: the
    field, the value").
  - Same user (another user's request is "no such pre-check request") and same project; a simulation and a real
    request never share checks; the named request must be a pre-check on its pre-check page (not mid-correction) with
    passed checks; only a data operation may name one.
  - Added (s12b): one pre-check backs one approved write. The queue refuses a pre-check whose copied checks already
    backed an approved data operation, and switchboard_consume_run_link checks it again at the click, under the
    project's advisory lock, so two requests copied from one pre-check can't both write, nor one request twice (a used
    link of an earlier version of the same request counts). Keys set to null count as left out.
  - Closed (Alex, s12c, in 251): switchboard_correct_run_request is replaced so each edit kind changes only its own
    row of the correction table, besides the wording keys and, for a kind that reruns a check, the run's own steps,
    phases, details, kept, run_tag and still_valid: value operation.value; file operation.file; field operation.field
    and undo; records selected_by (not its kind or sandbox filter), counts, operation.steps and undo; records_filter
    all of selected_by (its sandbox filter too), counts, operation.steps and undo; sandbox_filter selected_by.sandbox_text
    and not_rehearsed; code the code. Ids to a filter is a records_filter correction. Any other change is refused, naming the field (orgs, selected_by.text,
    counts.total). 250's supersede of older reviews on a code correction is kept exactly.
  - Closed (Alex, s12c): no correction changes or drops pre_check_request_id; refused, naming it.
  - **Where the sample lives at the write (s12c):** when the queue copies a pre-check's checks it moves the pre-check's
    switchboard_run_samples row to the new data operation request, expires_at unchanged (reply `moved_sample`). The
    production approve page's preview shows it; the pre-check's page no longer does. The runner drops it from the
    write's own request (switchboard_drop_run_sample with the data operation's request id) at the write's final
    status. No sample on the pre-check: nothing moves. Open (for Alex): two data operations queued from one pre-check
    before either is approved; the sample goes to the first, so if the second is approved its page shows none.
- **Result line (Alex, s12b):** a correction's Approve (as_rerun) posts `run <link id> reruns`; a write approval stays
  `run <link id>`. Plumbing adds "reruns" to the extension's POST_LINE. The page builds it (runRerunsLine) from the
  approve reply's as_rerun; switchboard-run-pages' /approve follows at s12c.
- **For B3 (the queue tool):** the code review of a data operation that carries code is recorded on the data
  operation's own request (consume checks switchboard_code_reviews by request_id), not on the pre-check's.

### 10d. B3 as built (s13b, 2026-11-24): the MCP tools

- **One copy of the rules.** supabase/functions/_shared/tools/switchboard-runs.ts imports
  src/switchboard/runs/runContract.js itself (requestProblems, codeReviewProblems, EDIT_RERUNS), as samScores.ts and
  notify-dispatch already import from src/. For that, runContract.js imports `./codeDiff.js` (with the extension, which
  Deno and node need and CRA accepts), and supabase/functions/mcp/deno.json maps `diff` to `npm:diff@5.2.0` (the
  version package.json pins). codeDiff.js needed no change: its only import is `diff`. Neither file imports anything
  else, and both are on main.
- **The tools**, each running the page's rules first (a refusal lists every problem, and nothing reaches the
  database), then its 250/251 function, whose refusal comes back word for word as "refused: <message>" (codes 28000,
  P0002, 55000, 23514, 22023, 22P02; anything else is an operational error, without refusal wording):
  - queue_switchboard_run_request, **tier 2**: it adds a request row, which nothing acts on until Alex approves its
    page, but with pre_check_request_id it also updates an existing row (the pre-check's sample moves onto the new
    request), and an update of an existing row is tier 2 (cold review, s13b). It takes {request}; refuses evidence, a sample and a correction before anything; pre_check_request_id only on a data
    operation, a uuid (lower-cased). Returns {request_id, version, copied_checks, moved_sample}.
  - correct_switchboard_run_request, **tier 2**: it updates an existing request, raising its version and voiding its
    checks and live links (audited, reversible by a new correction or request). Takes {request_id, edit_kind,
    request, changed}; it reads the request's base page, then runContract checks the corrected request on its base
    page (counts, undo, deadlines) and, for a kind that reruns a check, its steps as a correction page's (only what
    the edit reruns). pre_check_request_id is lower-cased, as the queue stores it.
  - issue_switchboard_run_link, **tier 2**, as issue_switchboard_link: it inserts the link row a page opens with. Takes
    {request_id, review_id?}; returns {link_id, url, headline, version} whole.
  - record_switchboard_code_review, **tier 2**: it adds a review and marks older reviews of the request superseded (an
    update). Takes {request_id, review}; codeReviewProblems first; refuses status, acknowledged, acks, answers and
    superseded_by (Alex's side, on the page).
  None is tier 3: approval is never in the chat, it is Alex's click on the page.
- **queue_switchboard_git:** gitnewtree's client, lane (Fast track, Main, Side road, Country road) and main (true only)
  are in its schema, from plumbing's GIT_KEYS on main. The schema is `z.object({...}).strict()`: an unknown key is
  refused by the SDK's parse (MCP error -32602, "Unrecognized key"), before the handler and so before any link, and
  the advertised JSON schema has additionalProperties: false. Every key it took before is kept. Before this,
  client, lane and main were stripped by the schema and never reached gitnewtree.
- **Deployed (s13c, 2026-11-24):** mcp deployed to zuqjyfqnvhddnchhpbcz after the gitsync (action
  f3a62469-e19a-4eee-b3ed-4e5f8d0d806e; it brought nothing under mcp/ or _shared/tools/). Smoke test, read-only: a live
  queue_switchboard_git call with an unknown key and a bad project code was refused by the server's parse, "MCP error
  -32602: Input validation error: ... Unrecognized key", before the handler and so before any link. The four new
  tools show only once the claude.ai connector reconnects (the session's tool list is cached at its start); the
  listing check is that reconnect.
- **From B3's cold review:**
  1. Closed by 252 (s14, drafted): a correction that reruns a check keeps the request's own steps and phases in
     request.base_steps and base_phases, taken from the row and never from the chat (a correction drops a chat-sent
     base_steps; a second correction keeps the first one's), while the correction page shows only its rerun steps.
     Closed (Alex, s14b, in 252): switchboard_queue_run_request refuses base_steps and base_phases from the chat,
     naming the key ("leave base_steps out: only a correction keeps the request's own steps and phases"), as it refuses
     evidence; everything else in it is 251's, unchanged. 252 is numbered 252_correction_steps.sql.
     switchboard_record_run_evidence restores them when the request returns to its base page, and a multi-object run's
     write_step entries take their object, kind and count from operation.steps, so a records correction's counts carry
     through. A request with no phases of its own gets none back. A request corrected before 252 has no base_steps
     and keeps its steps on return.
  2. Closed by 252: a correction whose kind reruns the rehearsal (value, file, field, records_filter, sandbox_filter,
     code) may add exactly one {alias, org_type sandbox, role rehearsal} org to a request that has none. Any other
     orgs change, a second sandbox, a non-sandbox rehearsal org, swapping an existing sandbox, or adding one on a kind
     that doesn't rerun the rehearsal is refused ("it also changed orgs"), as is a sandbox under an alias the request
     already uses (the target's, say).
  2a. Also in 252 (cold review): a records or records_filter correction may change a multi-object run's step counts,
     never its steps' objects, kinds or number (251 left operation.steps out of the comparison whole). The kept base
     steps keep any null fields inside them.
  3. Closed by B4 (s15b): changed.still_valid and phases[].state "passed" came from the chat; consume reads only the
     evidence column, so approval was safe, but the page could show passes that don't exist. The real source builds
     both from the evidence (10e).
- **Also in 252:** a wording or allowance edit keeps the row's page key. 251 stored the chat's page, so a wording edit on a
  correction page set request.page to the base page while the row stayed a correction. On a correction page it also
  keeps the correction's changed block (the page shows what it reruns) and adds the wording edit as changed.wording.
- **252 live (s14c, 2026-11-24):** applied (action af4a4305-53dd-4d48-b23c-e0733ea127cc, run
  8917e8e6-02ee-4108-a358-aaf41bdb79c7, 13 statements, CONFORMANT, 123 tables). 4_correction_steps_test.sql queued with
  --test (action 9283ede0-b2a8-4e95-bc02-db205f724c5c).

### 10e. B4 as built (s15, s15b, 2026-11-24): the live pages

- **Routes** (src/App.js, beside /approve/, which is unchanged): /run/:token and /review/:token, both lazy-loaded
  (src/switchboard/runs/LiveRunRoute.jsx). A signed-out visitor gets "Sign in with Google", which returns to the same
  address. The preview is read once at open. An unknown token shows the function's (the database's) own words; a
  voided link "This link was voided (<reason>). Nothing was approved."; an outdated one "The request was corrected since
  this link was issued. Nothing was approved." (the wording of switchboard_consume_run_link's refusals). A review link
  on /run/, or a run link on /review/, says which address to open. /run-sim/ stays dev-only.
- **Data layer** (liveSource.js): callRunPages POSTs switchboard-run-pages/<route> with the session's JWT and the anon
  key; a refusal throws a RunPagesError carrying the function's error text word for word, and the pages show it with
  nothing added (refusalNote, look.js). liveRunSource and liveReviewSource are the real sources. Their kind is fixed from
  the database's request.simulation: 'real' only when it is false, so the SIMULATION strip shows otherwise. Approve,
  rerun and resend send the token, the preview's fingerprint and the newest desktop answer (asked at open, on Check
  again and at the click, Q9); Approve also sends the count: the preview's total_count, exactly (s16). The review
  answers send token, answer, text, acks and the desktop.
- **Status from the evidence** (runContract statusFromEvidence): on a pre-check, data operation or correction page the
  phases are rebuilt: "Pre-check and rehearsal" passed when every write check (count, login, automation, backup,
  rehearsal) is in use, at the newest, "(run again)" when that came after rerun_at; "Data operation" waiting once it
  has, else not started. A correction's "Still valid" is every check in use with its own time. The expiry was already
  validUntil(evidence). An undo or check page keeps the chat's phases: they report the earlier run, which has no
  evidence here (for Alex: the runner could record that run's outcome for them later).
- **Result lines:** the pages show the function's own reply line: `run <id>`, `run <id> reruns`, `run <id> resent`,
  `run <id> cancelled[: <note>]`, `review <id> ...`, each "SIMULATION "-prefixed for a simulation. A simulation's
  ResultLine has no data-switchboard-status block, so the extension never posts it (plumbing L3). The
  data-switchboard-project and data-switchboard-kind marks are unchanged.
- **After the cold review (s15b):** the preview's run is the link's newest sf_run, which may be a rerun (a correction's
  Approve or the expired-checks rerun). The real source never treats a rerun as the write: while it is approved and not
  finished the request carries rerun_pending and the page waits with no Approve; once it finishes, the same link offers
  what comes next (Approve after a pass, the rerun again after a failure). "Still valid" lists only checks that passed
  before the correction. A correction's Approve says "Once they pass, this same page offers the data operation." A
  review already answered shows its answer with nothing to click. A simulation's ended link keeps the strip.
- **Closed in s16 (both s15b open items):**
  1. **The count.** The page worked the count out from the request's counts, which a correction could leave apart
     from total_count. Now migration 253 (numbered at s16; written and queued at s16b) has switchboard_run_preview
     return the row's total_count at the top level, every other behaviour of 250's preview unchanged. The page sends
     exactly that with Approve (approveCount(preview)), never a number of its own; with none it sends null, which a
     write refuses. On a write page (data operation, undo) the count shown (shownTotal: total or expected;
     undo_up_to or expected on an undo) must equal total_count; when they differ (a correction can part them) the
     page offers no Approve and says why, so Alex never approves a number he wasn't shown. The page needs 253 applied
     before it ships; until then a write's Approve is refused on the count,
     and nothing runs. Test: supabase/tests/sb3_pages-h6v/5_preview_count_test.sql.
  2. **The error boundary.** RunErrorBoundary (look.js) wraps each live route, keyed by token: a render failure, or a
     failed load of RunPage or CodeReviewPage (now lazy-loaded inside it), shows "This page couldn't load. Nothing has
     run." with a Reload button in the run page's look, with no strip and no Approve. A failed getSession now ends in
     the message too, rather than staying on Loading. s16b: App.js imports RunErrorBoundary from look.js and wraps
     the two lazy routes (/run/, /review/) outside their Suspense, so a failed load of LiveRunRoute's own chunk shows
     the message too. /approve/ and every other route are unchanged.
  3. **s16b:** 253_preview_count.sql written (the s16 _pending_ file, header renumbered, body unchanged), the
     _pending_ file deleted, 253 queued. 5_preview_count_test.sql follows once 253 is applied (s16c).
  4. **s16c:** 253 is live (action 6b041669-0b30-4a6a-9eef-069205953db1, run b11a37fb-4495-4e4d-8dfa-c0f63888d9a6,
     CONFORMANT, 123 tables). 5_preview_count_test.sql queued with --test (action
     756bd1ca-160b-465c-8fd0-123fc42a9536); its result must say all_passed, 19 of 19. B4 and 253 are committed on
     this branch (bfb2e49) and merge with 254's Checkpoint.

### 10f. The write's outcome (s17, 2026-11-25; migration 254, agreed with plumbing and the hub)

Plumbing's runner keeps only {ok, exit_code, pass, checks} on a run row, and switchboard_prune_runs clears a run's
result after 30 days, so a data operation's or undo's outcome is kept on its request.
- **Columns** on switchboard_run_requests: outcome (jsonb: a JSON object of at most 64 KB, stored as given), outcome_run_id
  (uuid), outcome_recorded_at (timestamptz). All null until recorded, and all three set together (a check constraint).
- **switchboard_record_run_outcome(p_run_id, p_outcome)** returns {recorded, already, request_id}, for the service role
  only (the runner, after a write's result). It is accepted only for a run that exists, is mode real and has finished
  (succeeded or failed), whose action is an sf_run that its link approved (link.action_id = the run's action_id), on a
  request whose base page is dataop or undo, not a simulation. Refused:
  - a pre-check's run (base page precheck);
  - a rerun (a correction's Approve or the expired-checks rerun set rerun_action_id, never action_id);
  - a run a resend superseded;
  - an unfinished run, a dry run, or a run that never started (expired_not_picked_up);
  - a non-object or an outcome over 64 KB.
  Once per run: the same run again returns already true and changes nothing. A later run of the same link (a resend)
  replaces it, since only the link's current action is accepted. A run approved through another link never replaces
  it: a request corrected after its write can be written again through a new link, and the first write's outcome
  stays as the record of a real change (the second write's outcome is then refused, for Alex below). It locks the
  request, then the link, as consume does, and checks the link's action again under the lock. It never touches
  evidence, the 24-hour clock, the page, the version or the count, so nothing about what can be approved changes.
- **switchboard_run_preview**: 253's, plus outcome, outcome_run_id and outcome_recorded_at at the top level, only on the
  link whose approved run recorded the outcome (null on any other link of the request). The page also shows it only
  once its link is used.
- **Alex's choice (s17b, option A): once a write has run, the request can't be corrected.** A further change is a new
  request through diagnosis, with its own pre-check. 254 also replaces switchboard_correct_run_request whole: 252's,
  plus one refusal first, before anything changes. On a data operation or undo request, every correction kind,
  wording included, is refused while an approved write on it has started or may still start: a link's approved action
  (link.action_id) that was picked up, has a run (other than one marked expired_not_picked_up), or is still consumed
  and within its 15 minutes. The refusal says "switchboard_correct_run_request: a production write already ran on this
  request (action <id>); queue a new request through diagnosis. No link was issued." Only a write that never started
  (failed as expired_not_picked_up, or consumed, unpicked and past 15 minutes) leaves the request correctable.
  Pre-check requests are unaffected. Consume locks the request first, so an Approve can't cross a correction; a
  pickup locks only its action, so the correction locks every approved action of the request before it reads them.
  Test: 6_run_outcome_test.sql (36 checks). **s17c:** 254 is live (action 274a4371-64e1-46b8-b085-87c674e219d3, run
  fb4a48a5-051e-412a-acd4-b5b5ca632651, 17 statements, CONFORMANT, 123 tables); the test is queued with --test
  (action d9f8a2cc-1258-409c-9030-8555fc451d0c) and must say all_passed, 36 of 36. A request is then written once, so one outcome slot is enough; "the first
  write's outcome is kept, another link's is refused" stays as a backstop.
- **The display** (RunPage's Outcome, below the status line, on data operation and undo pages only). The shape belongs to
  the data runs thread, so the page reads only the parts this design names (runContract outcomeView), and a missing or
  malformed part is simply not shown:
  - `changed`, a count: "Changed: N records";
  - `rows`, [{label, before, goal, after, knock_on}]: a Check / Before / Goal / After table, knock-on rows last and
    labelled "Knock-on:";
  - `stopped`, {already_changed, saved_on_pc (text or a list)}: "Stopped. Already changed: N records" and "Saved on
    the PC:" with each path.
  Nothing else in the outcome is shown. Simulations: run-finished-outcome and run-stopped-outcome.
- **For the data runs thread to confirm:** the key names above (changed, rows with before/goal/after/knock_on, as
  sb/lib/prodrun.mjs displayCopies plus after, and stopped.already_changed and stopped.saved_on_pc). The database
  doesn't depend on them; only the page does.
- Test: supabase/tests/sb3_pages-h6v/6_run_outcome_test.sql.

## 11. Build order (CLI steps)

| Step | What | Est. |
|---|---|---|
| A1 | spec, progress, look.js, runContract.js and its test | 1 |
| A2 | RunPage parts 1-16; pre-check page and data operation update; simulation.js; /run-sim route | 2 |
| A3 | desktopCheck and its states | 1 |
| A4 | data operation insert, upsert, delete, undelete, multi-object; undo page | 2 |
| A5 | correction page; not started and Try again; checks expired; check what happened | 2 |
| A6 | code review page; `diff`; acks, notes, superseded | 2 |
| A7 | Alex tests in desktop Chrome; fixes | 1 |
| **Phase A** | | **11** |
| B1 | migration: tables, functions, grants, register_table; tests in supabase/tests/sb3_pages-h6v; queue; conformance; Checkpoint | 2 |
| B2 | switchboard-run-pages function, tests, config.toml; deploy | 2 |
| B3 | MCP tools switchboard-runs.ts and mcp/index.ts; deploy | 2 |
| B4 | real source; live routes /run/ and /review/; end to end on a sandbox with the data runs thread | 1 |
| **Phase B** | waits on plumbing's helper kind and the data runs thread | **7** |
| **Total** | | **18** |
| C | switch-over, later, approved separately: today's page drops "Approve" and imports look.js; new runs stop using sf_datawrite links. look.js imports localTime and shortHash from ApprovePage today, so C first moves those two into a small shared module both import, to avoid a circular import | 2 |

## 12. Decisions (Alex, 2026-11-23)

Q1 copy the look into look.js; Q2 a pre-check link has no expiry; Q3 jsdiff at an exact version, our own rendering;
Q4 Claude can't read the sample; Q5 plumbing owns the new helper kind, and Phase B waits on it; Q6 one 2-second wait for
the extension's one reply; Q7 the simulation is dev-server only; Q8 review text in the chat line capped at 200
characters, the full text kept on the review; Q9 the page asks the desktop again at the Approve click; Q10 consume
refuses while one of today's links, or a run, is live for the same project (by a read only); Q11 "Not started" is
consumed, never picked up, approved over 15 minutes ago, pending plumbing's agreement (since agreed: part 4.5
supersedes this); Q12 one click, buttons disabled
while busy.

## 13. Files

- src/switchboard/runs/: look.js, runContract.js, RunPage.jsx, desktopCheck.js, CodeReviewPage.jsx, codeDiff.js,
  simulation.js, RunSimulation.jsx, each with its test.
- src/App.js; package.json and package-lock.json (`diff`, A6).
- Phase B: supabase/functions/switchboard-run-pages/; supabase/config.toml;
  supabase/functions/_shared/tools/switchboard-runs.ts and its test; supabase/functions/mcp/index.ts and its test;
  supabase/migrations/_pending_sb3_pages-h6v_run_pages.sql; supabase/tests/sb3_pages-h6v/.
- Not touched: ApprovePage.jsx, ApproveFixture.jsx, switchboard-runner.

## 14. Phase C: switch-over plan (s18, 2026-11-25; a plan only, for Alex to approve)

Main at 9b2b29b holds 250-254, switchboard-run-pages, the four run-page MCP tools, and the live /run/ and /review/
pages beside today's /approve/ pages (unchanged). The end-to-end test waits for plumbing's extension reinstall (L3).

### 14.1 Inventory: today's /approve/ page kinds

ApprovePage.jsx renders every kind from the runner's preview. The url's `?kind=` is display only (sql, git or deploy;
anything else shows as sql). Each kind keeps its `data-switchboard-*` marks and its result line word.

| Kind (line word) | Queued by | What it shows today | C changes it? | Why |
|---|---|---|---|---|
| sql (`sql <run id>`): dry run, then Approve | scripts/sql-queue.mjs, issue_switchboard_link | SQL, the dry run's counts, "Approve and run for real" | look and heading | No new page replaces it; the heading goes ("Approval required" is enough) |
| sql test (`sql <run id>`): runs on open | sql-queue.mjs --test | the test result; no red bar, no heading already (s90d) | look only | It already has no heading, and runsByItself keeps it without the bar |
| git (`git <action id>`), with gitpush Finish's no_prod_deploy line and then.send chain | queue_switchboard_git | the command lines, Approve and run | look and heading | Unchanged behaviour; it is not a run page |
| sb_setup (`sb`) | queue_switchboard_sb_setup | sb lines, the files it writes | look and heading | as git |
| sf_check (`sf`) | queue_switchboard_sf_check | the check lines | look and heading | as git |
| sf_read (`sf`), with the red PRODUCTION FULL DATA banner | queue_switchboard_sf_read | the read's lines | look and heading | as git |
| sf_dataquery (`dataquery`), orange production or sky-blue sandbox read banner | queue_switchboard_sf_dataquery | the queries, their hashes, the mode | look and heading | Read only, diagnosis's counts and exports. Not a write, so the run pages don't replace it |
| sf_dataop (`dataop`): Data run v1, production write | queue_switchboard_sf_dataop (from `sb prod dataop-link`) | the stamped plan's rows, the write | heading now; **retired** later (gated) | "The old data run link is retired": the run pages replace it. Common Defense ran on it |
| sf_datawrite (`datawrite`): Data run v2, bulk, batch or undo | queue_switchboard_sf_datawrite (from `sb prod datawrite-link`) | the gate, write, check and upload steps | heading now; **retired** later (gated, see Q1) | the run pages replace it too. Clients may have runs mid-flight on it |
| sign-in, loading, ended link | (every kind) | plain text | look and heading | no marks |
| /approve-fixture/:kind (dev server only) | ApproveFixture.jsx | ApprovePage on fake data | follows ApprovePage | its tests follow |

Untouched by C: the runner (switchboard-runner), the link builder (migrations 189-227: `/approve/<token>?kind=..`,
and the `stakes=change` that claude-watch.js matches in the chat), the /run/ and /review/ pages, and every database
function.

### 14.2 The steps, in order

**Safe now (no behaviour change):**

**C1. Today's pages take the look from look.js, and the heading goes.** One CLI step.
- Files:
  - new src/switchboard/format.js holding localTime, shortHash and shortStamp;
  - ApprovePage.jsx re-exports them, so its callers and tests are unchanged;
  - look.js imports them from format.js instead of from ApprovePage, which breaks the circular import before
    ApprovePage imports look.js;
  - ApprovePage.jsx uses look.js's BUTTON, SECOND_BUTTON, RED_BAR, the banner classes and RunShell (with
    `approvable` = needsApprovalHeader, and `source={kind: 'real'}`);
  - ApprovePage.test.jsx and ApproveFixture.test.jsx update.
- Changes: the frame and the "Approve" heading (gone on every kind; inbox note ac562aef). Kept: Shell's red bar only
  while the page waits for a click (runsByItself), every word, every button, every `data-switchboard-*` mark, and
  ApprovePage's own ResultLine with its status block. look.js's ResultLine is not used here: with `sim` it drops the
  status block.
- Before it: nothing gates it. Don't deploy it while a client fix has an /approve/ link open (a reload mid-approval
  would show the new look). Alex names any that are open.
- Check:
  - a new test renders every kind (fixtures for sql, sql test, git, sb, sf_check, sf_read, dataquery both org types,
    dataop, datawrite bulk, batch and undo, cancelled and sent) and asserts the same `data-switchboard-*`
    attributes and values, and the same result line text, as before C1;
  - no SIMULATION strip on any kind;
  - the red bar exactly where it was;
  - no "Approve" heading;
  - the runs folder, the app suite and build;
  - Alex looks at /approve-fixture/<kind> in desktop Chrome.
- Roll back: revert the commit; there is no data or function change.

**Gated on client work:**

**C2. The old data run links are retired, and new data runs use the run pages.** One CLI step, now s24 (s20 to s23b
went to the extension's marks, the run's end, the sql bar and the run pages' wording).
- Before it (all three, each named in the prompt):
  1. Alex says Common Defense Fix D and iwh_ab_codefix-p8v are finished. A read shows no sf_dataop or sf_datawrite
     action in switchboard_actions that is queued, linked, consumed or picked up and unfinished.
  2. The data runs runner is live: B4's end-to-end test on a sandbox passed (an sf_run picked up, run, its evidence
     and outcome recorded).
  3. Plumbing's extension is reinstalled with L3: it injects into /run/ and /review/ and posts the run and review
     lines.
- Files:
  - supabase/functions/_shared/tools/switchboard.ts: queue_switchboard_sf_dataop and queue_switchboard_sf_datawrite
    refuse, with one line naming queue_switchboard_run_request and issue_switchboard_run_link. Their argument checks
    stay for one release.
  - mcp/index.ts: their descriptions say "retired".
  - mcp/index.test.mjs and the tools' tests.
  - Deploy mcp (db:deploy, main's commits present).
- Kept: ApprovePage's DataopRun and DatawriteRun renderers and the runner's kinds, so an action already queued still
  shows, approves or cancels; get_switchboard_run and get_switchboard_sf_result for history.
- Check:
  - each retired tool refuses with its pointer;
  - an old action's /approve/ page still renders (a fixture test);
  - a simulated run request goes queue → link → page → `SIMULATION run <id>`.
- Roll back: revert and redeploy mcp. Nothing in the database changed.

**C2 done (s56, 2026-12-02, Task 6.pg1).** Built as above, with these details:
- The gates:
  - Alex lifted them in the s56 prompt: Common Defense Fix D and iwh_ab_codefix-p8v don't need the old links, and L3 was reinstalled Nov 25 (extension 1.2.40).
  - claude.ai's two read-only checks passed: no open old action, and cd_bulk_proof-b7p's sf_run insert, update and delete on the actblue sandbox all passed (the latest 2026-12-02 16:09 UTC).
  - Re-run just before the change (get_sql_read): sf_dataop has 1 failed; sf_datawrite has 1 failed and 2 succeeded. None is queued, link_issued or consumed.
- switchboard.ts:
  - `DATA_RUN_LINKS_RETIRED` replaces s51b's `NO_ANONYMOUS_APEX`. It reads: "The old data run links (sf_dataop, sf_datawrite) are retired: queue a data run with queue_switchboard_run_request (the pre-check, then its data operation on the same request; the runner runs it as an sf_run) and give Alex its /run/ page with issue_switchboard_run_link."
  - Both handlers throw it on every call, bulk included, before anything is read, queued or linked.
  - issue_switchboard_link now reads the action's kind with its fingerprint. It refuses an sf_dataop or sf_datawrite action whatever the fingerprint, naming the action and the same sentence. A refused action gets no link.
  - The database's switchboard_issue_link is unchanged (no SQL in this step), so a refusal there waits for C3's guard.
  - The payload checks and headlines stay exported, with their tests.
- mcp/index.ts:
  - Both tools stay registered with "(retired)" in the title.
  - Both descriptions start "RETIRED: DON'T CALL THIS TOOL" and quote the sentence.
  - Both have an empty inputSchema, so any call reaches the refusal instead of a schema error.
  - issue_switchboard_link's description says it refuses those kinds.
- Tests:
  - switchboard.test.mjs: each tool's refusal, with no database call for any kind or argument; issue's refusal for both kinds and both fingerprints, while sql, sf_read, sf_dataquery and git still link.
  - index.test.mjs: the descriptions, the empty schemas, the sentence equal to switchboard.ts's, and the four tools the sentence names are registered.
  - The run-request path is unchanged: switchboard-runs.ts isn't touched and its tests pass, and so do ApprovePage's and the fixture's.
- Cold review (one round, fresh read-only Agent): nothing blocking. Taken:
  - the file header and the two section banners in switchboard.ts now say the tools are retired;
  - the description says "whatever arguments are passed" (a client that sends no arguments object gets the SDK's input error, as every no-argument tool does; the platform's call budget is checked before the handler, as before);
  - the description constant moved out of the imports.
  - Left: the database's switchboard_issue_link still links these kinds over RPC (C3's guard).
- Deployed mcp after the review.

**6.pg1, s57 (2026-12-02): a removal page's start-marker wording (data runs' s52d).**
- Data runs' s52d changed two step texts on the remove_temp_code page:
  - confirm_gone, with no delete_id_file step: "Confirm the class and its test class are gone, then delete the class's start marker."
  - confirm_gone, with a delete_id_file step, is unchanged: "Confirm the class and its test class are gone, and, on its own, that the Id file is gone."
  - delete_id_file: "Delete the Id file X and the class's start marker from production."
- Real pages take these texts from manifest.steps, so they show the new words already.
- No place in src or supabase/functions had the old wording:
  - runContract.js's step table (stepDef) holds only each step's group and org;
  - RunPage.jsx shows manifest.steps[].text and falls back to the step code;
  - the runner checks codes only.
- The /run-sim fixtures showed placeholder words ("Delete id file.", "Confirm gone.").
- simulation.js's SIM_TEXTS now gives the module's three texts on a remove_temp_code page. delete_id_file names the Id file by idFileName, from removal_of.run_tag. Other pages keep the placeholders.
- simulation.test.js checks every removal scenario, in both shapes, and that no other page changed.
- runContract.js is unchanged, so neither mcp nor switchboard-runner was deployed.

**C3 (later, optional; not in the 2): remove what C2 kept.** It comes after C2 has held with no old data run action
open:
- the two renderers from ApprovePage;
- the tools' code;
- the runner's kinds (switchboard-runner, this repo);
- the guard refusing new sf_dataop and sf_datawrite rows (plumbing's actions guard);
- `sb prod dataop-link` and `datawrite-link` (the data runs thread, switchboard repo).

About 1 step here, plus the other threads' own.

**Skills (wrap-up slice, not this thread).** At C2, salesforce-workflow and cli-workflow will need to point at:
- the production write flow: queue_switchboard_run_request, then issue_switchboard_run_link, then the /run/ page
  (pre-check and rehearsal, then the data operation on the same request), in place of `sb prod dataop-link` with
  sf_dataop and `sb prod datawrite-link` with sf_datawrite;
- the result lines: `run <link id>`, `run <id> reruns`, `run <id> resent`, `run <id> cancelled: <note>`, and the
  `review <id> ...` lines, in place of `dataop` and `datawrite`. A plain simulation's `SIMULATION ` line is never
  posted; a pretend run's is (s28), and its PASS is made up;
- corrections: correct_switchboard_run_request before a write runs. After that it is a new request through diagnosis
  (254);
- code review: record_switchboard_code_review, then the /review/ link;
- the outcome: the page's "What the run did", from switchboard_run_requests.outcome.

### 14.3 Risks, and how each step avoids them

- **The extension's marks (bridge-core.js 697-741):** it reads data-switchboard-running, -run-id, -project, -kind,
  -cancelled and -reason, and the status block (data-switchboard-status, -status-text, -retry). A renamed attribute
  or a moved status block silently stops posting. C1 keeps ApprovePage's markup for all of them, and its new test pins
  the full set per kind.
- **The route:** the extension's content script matches only `/approve/*` (bridge-core.js 222), and claude-watch.js
  matches `/approve/` links with `stakes=change` in the chat. C1 and C2 change neither the route nor the link.
- **A false SIMULATION strip:** RunShell shows the strip unless the source's kind is exactly 'real'. C1 passes
  `{kind: 'real'}`, and its test asserts no strip on every kind.
- **The circular import** (look.js imports localTime and shortHash from ApprovePage): C1 moves them to format.js first.
- **The red bar's meaning (s86ag):** the bar means "waits for your click". C1 drives RunShell's `approvable` from
  needsApprovalHeader, unchanged, so a sql test still has none.
- **Client runs mid-flight:** C1 changes no behaviour. C2 keeps the renderers and the runner's kinds, and is gated on
  Alex naming both client runs finished and a read showing no open old data run action.
- **Skills that still say sf_dataop or sf_datawrite:** C2's refusal is one line naming the new tools, so a Claude
  following an old skill is turned round, never stuck. The skills are rewritten in the wrap-up slice.
- **Run lines not posted:** without L3 a run page's line isn't posted, only copied. C2 waits for the reinstall.

### 14.4 Estimate

C1: 1 step. C2: 1 step. **Total 2, as planned.** C3 is optional cleanup after C2 has held, about 1 more here, and it
isn't counted. The DB guard and the helper's link commands belong to plumbing and the data runs thread.

### 14.5 Questions for Alex

1. Does "the old data run link" mean sf_dataop only, or sf_datawrite too? **Recommend both:** the run pages replace
   both writes. sf_dataquery stays, since diagnosis's read-only counts and exports aren't writes.
2. Should C2 retire the tools by refusing with a pointer, or remove them? **Recommend refusing** for one release,
   then removing them in C3.
3. Should ApprovePage keep the dataop and datawrite renderers after C2? **Recommend yes**, until no such action is
   open (C3).
4. When should C1 run? **Recommend now:** no behaviour changes. Say which /approve/ links are open, if any, and C1
   waits for them.
5. Should plumbing add a guard refusing new sf_dataop and sf_datawrite rows after C2? **Recommend yes, in C3,** as
   the database's backstop to the tools' refusal.

**Alex's answers (s19, 2026-11-25): all five recommendations.**
- Q1: retire both sf_dataop and sf_datawrite, and keep sf_dataquery.
- Q2: the old tools refuse with a pointer for one release.
- Q3: keep the old renderers until no old action is open.
- Q4: run C1 now, and ship it only when no /approve/ link is open.
- Q5: a database guard from plumbing, in C3.

### 14.6 C1 as built (s19)

- **format.js** (new) holds localTime, shortHash and shortStamp. ApprovePage.jsx re-exports them, and look.js imports
  them from format.js, so look.js no longer imports ApprovePage. ApprovePage imports look.js without a cycle.
- **ApprovePage.jsx:**
  - Shell is RunShell with `source={kind: 'real'}` (so never the SIMULATION strip) and `approvable` =
    needsApprovalHeader (the bar's rule unchanged). There is no "Approve" heading on any page.
  - BUTTON, SECOND_BUTTON, REASON_INPUT, BANNER_LINE and the banners come from look.js: PRODUCTION_BANNER,
    SANDBOX_BANNER, and the new RED_BANNER for PRODUCTION FULL DATA. The classes are the same, only their order
    changed. The result box keeps its own class string, since look.js's PANEL adds text-dark.
  - RunShell's frame adds the card's `run-card` testid and the mb-6 spacer where the heading was; nothing else differs.
  - Every word, every `data-switchboard-*` mark and ApprovePage's own ResultLine with its status block are unchanged.
- **The bar's testid** is RunShell's `run-approval-required` (it was `approve-stakes-change`). Nothing outside the
  tests read it; the extension matches links by `stakes=change` in the url, not the page.
- **Pinned** (ApprovePage.test.jsx, "C1: every kind keeps its marks"): written and run against the code before C1,
  then kept unchanged. For each of 11 previews (sql, git, sb_setup, sf_check, sf_read, sf_dataquery production and
  sandbox, sf_dataop, sf_datawrite batch, bulk and undo) it checks:
  - the running mark while Approve is in flight;
  - the full ordered list of `data-switchboard-*` attributes and values once approved and once not run;
  - the result line;
  - the hidden status block;
  - no SIMULATION strip.
  The sql test, a `?kind=deploy` link, sign-in and an ended link are pinned the same way, as is the status block's
  text and Try again sitting inside it.
- **s19b finding (Alex's screen test 2), a bug from before C1, not caused by it.**
  - What happens: on today's /approve/ page the red "APPROVAL REQUIRED" bar stays after Approve and after Don't run.
  - Why: the bar follows the preview, not the state. Before C1, ApprovePage's Shell drew it whenever
    `needsApprovalHeader(preview)` was true (HEAD at 9b2b29b, ApprovePage.jsx:522-530). Every page past loading passes
    `preview`, and nothing clears it after `setReal` or `setCancelled` (lines 688 and 702). C1 kept that rule exactly
    (`approvable={needsApprovalHeader(preview)}`).
  - Where: the live page as well as the fixture, every kind.
  - The run pages differ: their bar goes once nothing can be approved.
  - Pinned: the marks tests now assert the bar is still there after Approve and after Don't run, for every kind. A
    fix flips those asserts.
  - **Proposed fix, a separate step:** pass `approvable` only while an Approve is still on offer:
    `needsApprovalHeader(preview) && !real && !cancelled`. On sql, also not while the dry run is running, and not when
    its counts differ (Approve is disabled then). Flip the pinned asserts and add the sql cases. The extension doesn't
    read the bar, so its marks are untouched. About 10 minutes, page code and its test only.
- **s19c, the bar fixed (Alex chose to ship it with C1).** Shell takes `offered`, and the bar shows only when
  `offered && needsApprovalHeader(preview)`.
  - Git-shaped kinds: `!real && !cancelled`.
  - sql: `dry?.ok && !mismatch && !real && !cancelled`. So there is no bar while the dry run runs, when its counts
    differ (Approve is disabled then), when it failed (Approve isn't offered), or after Approve or Don't run.
  - Loading, sign-in and ended pages have none, as before.
  - Every word, mark, result line and status block is unchanged.
  - The pinned tests now assert the bar before acting and none after Approve and after Don't run, for every kind,
    plus the sql cases.
- **s22, sql: the bar first (Alex, "Bar first: yes").**
  - The problem: since s19c the SQL showed a few seconds before the bar, so the page looked read-only, as if it would
    close by itself.
  - Now the bar shows as soon as the page has the action, while the dry run is pending (`checking`: no dry run
    result, no Approve or Don't run yet, and no note, not even an empty one). "Run the dry run again" is pending too,
    so the checking bar comes back while it runs.
    - It reads "APPROVAL REQUIRED — checking the SQL first…". The note (RunShell's `approvalNote`) keeps its own
      case, so "SQL" stays upper case, and it takes the bar's size and spacing.
    - Approve is shown, disabled.
  - A clean dry run gives the plain bar and an enabled Approve, as before.
  - When the dry run fails, its counts differ, or the runner refuses it or can't be reached (a note), there is no bar
    and Approve stays off.
  - After Approve or Don't run the bar goes, as in s19c.
  - A sql test (it runs by itself) and every other kind keep s19c's rule.
  - Every mark, result line and status block is unchanged.
  - The tests now wait for an enabled Approve (approveOn) rather than any Approve button.

### 14.7 The page side of the extension contract: marks on /run/ and /review/ (s20)

For plumbing's L3 extension, which reads the live pages. Real pages only: a simulation page (the SIMULATION strip,
the /run-sim/ scenarios) carries none of these, and keeps `data-switchboard-kind="simulation"`.

**s28: a pretend run page is the one exception.** Its source's kind is `pretend` (liveSource kindOf: simulation true
and request.pretend present). It keeps the SIMULATION strip and `data-switchboard-simulation` on the root, and carries
every run page mark below as a real page does, with `data-switchboard-kind="run"` and a new
`data-switchboard-pretend` (empty) on the same project element. Its lines start SIMULATION (`SIMULATION run <link
id>`, `… reruns`, `… resent`, `… cancelled[: <note>]`), and ResultLine says so. Posting them is the data runs
thread's extension change. A pretend code review page stays unmarked, as a simulation. The /run-sim/pretend-precheck
scenario shows the marks on the dev server.

- **Every result line** (ResultLine, look.js), on the run and the review page: its container carries
  `data-switchboard-line` (the line exactly as shown in the copy block) and `data-switchboard-link-id` (the page's
  link id).
- **The run page's project element** (the one with `data-switchboard-project` and `data-switchboard-kind="run"`):
  - `data-switchboard-running`, present only while the Approve or resend request is out. It goes when the request
    returns, fails or throws. A desktop that isn't ready at the click sends nothing, so it never appears then.
  - `data-switchboard-action-id`, set from the `action_id` that Approve (switchboard_consume_run_link) or resend
    returns, never before. The expired-checks rerun sets neither mark: it is the pre-check, not the run. A
    correction page's Approve (its reruns, reply `as_rerun`) shows running while out but sets no action id, for the
    same reason. A reply with no action id sets none.
- **The review page** has the line marks only: a review has no action, so no action id and no running mark.
- Today's /approve/ pages keep their own marks unchanged.
- Tests: src/switchboard/runs/pageMarks.test.jsx.

### 14.8 How a run ended, on the run page (s21, s21b)

- **The bug (s21, the live end-to-end test).** The helper refused a real pre-check before anything ran: action status
  failed, run result {ok:false}, the reason in summary, no failure_reason (only the 15-minute expiry writes that,
  247). The page chose stopped or finished on failure_reason alone, so it said "finished". PASS and FAIL both end
  succeeded, so the page couldn't tell them apart either.
- **The preview (migration 255_preview_run_end.sql)** adds three fields to `run`:
  - `ok`: result.ok;
  - `pass`: result.pass;
  - `summary`: the first 500 characters.

  ok and pass are read only when they are JSON booleans, otherwise null. switchboard_prune_runs clears result after
  30 days and keeps summary, so a pruned run has ok and pass null and its summary still there. Test 7 covers each end.

  **Applied (s21e):** run 87e7b3ee-fd3c-4ff7-b73e-ca45da449b78. All five statements ran, and conformance came back
  "CONFORMANT — all 123 non-exempt public tables satisfy platform contract v1, and anon reaches nothing undecided."
  Test 7 (action fee25e15-0b17-4f84-aedd-661c9f09edec) ran as run 95b046e9-ae50-423c-b5bb-25c3212c2044:
  all_passed true, 49 of 49.
- **The page (runEnd in runContract.js)**, for a finished run that started:
  - **Failed:** status failed, ok false, or a failure_reason. It reads "failed" in the status line and "Failed <time>"
    in the used box, with "Reason: <summary>". Without a summary, the reason falls back to the failure_reason in
    words ('stopped' reads "The run stopped partway."; any other is shown as it is), then "No reason was recorded.".
    It never says "finished".
  - **Not ended yet:** a finished run row whose action isn't yet succeeded (the runner is still recording its
    evidence) reads running, never PASS. A sample run with no status counts as succeeded.
  - **PASS:** succeeded with pass true reads "finished: PASS".
  - **FAIL:** succeeded with pass false reads "finished: FAIL".
  - **Pruned:** pass null reads plain "finished".
  - **Never picked up:** a run the expiry closed shows only "Not started. Nothing ran." It used to show the used box
    as well, because the expiry sets finished_at. A run that finished before its pickup was recorded shows only the
    used box, no longer the waiting box as well.
  - **Not covered, a gap for later:** the live source hides a rerun's run (the expired-checks rerun, or a correction's
    Approve). A refused rerun therefore shows no reason: once it finishes, the page offers the rerun again.
  - **Cancelled:** a reopened cancelled link shows linkEndedReason, as before.
- **No end state draws a result line or carries `data-switchboard-line`:** the helper posts the done and failed lines.
  Don't run's own cancelled line, posted by the page, keeps its s20 marks.
- **Tests:** src/switchboard/runs/runEnd.test.jsx. The A7 test that pinned "stopped" now pins "failed".

### 14.9 After the click on /run/ and /review/: the wording here, the tab close in the extension (s23, s23b)

- **Wording (s23b).** On a real run or review page, ResultLine said "Paste this into the Claude chat, then close this
  tab." The extension posts the line, so it now says "This line goes to the Claude chat by itself; you can close this
  tab." (look.js REAL_LINE_NOTE).
  - It shows whenever the tab is still open, for example before plumbing's close lands.
  - Without the extension (missing, or not allowed on the host) nothing posts the line, though the sentence says it
    goes by itself. Alex's words, kept; flagged for him in s23b.
  - The simulation's sentence (SIM_LINE_NOTE) and every mark from s20 are unchanged.
  - Today's /approve/ page has its own ResultLine and keeps its words.
  - Tests: src/switchboard/runs/pageMarks.test.jsx.
- **Closing the tab is plumbing's, after hand-over (s23).**
  - The page never closes itself: ApprovePage has no `window.close`. The extension closes an /approve/ tab:
    - for a posted line, once the chat confirms it (`did === "sent"`), with closesApproveTab (switchboard
      extension/bridge.js:759, lib/bridge-core.js:350);
    - for a git-shaped kind, once the host has it, with closesGitApproveTab (bridge.js:450, bridge-core.js:353).
  - Both test the tab with isApprovePage → approveTokenOf (bridge-core.js:189-200), which matches only
    `/approve/<token>`, so a /run/ or /review/ tab is never closed.
  - Plumbing will close a watched /run/ or /review/ page on `did === "sent"`.
- **The wake on a /run/ click is plumbing's too.** The click's wake of the helper probably doesn't reach it from a
  /run/ page, for the same reason (approveTokenOf matches only /approve/).

## 15. Five items for the data runs thread (s25, 2026-11-25; a plan only)

sb3_dataruns-t8m asked for these, Alex agreed them, and the hub recorded them. Item a comes first: it blocks slice 1's
walk. Every migration below is unnumbered until its numbering step. Estimates come from the timing log:
- a page step with tests and a cold review: 7 to 11 minutes (s20, s21b, s22);
- a migration with its test: about 11 minutes (s21b);
- numbering, queueing and a test's queueing: about 1 minute each (s21c to s21e).

### 15.1 Where things stand today

- **A simulated request has no action.** consume spends the link and makes no action and no run (251:608, live as
  9629 in the snapshot).
- **Every write refuses a simulation:**
  - switchboard_record_run_evidence: "a simulation records no evidence", and `mode <> 'real'` is refused;
  - switchboard_store_run_sample: "a simulation holds no client data";
  - switchboard_record_run_outcome: refused for a simulation and for `mode <> 'real'`.
- **switchboard_runs.mode** allows only dry_run and real (189:155).
- **Both pickups** (switchboard_pickup_helper and switchboard_pickup_git, owned by the runner thread) open their runs
  as `real` (snapshot 10732, 10846).
- **Five inserts write an unpicked sf_run's expired run as `real`:**
  - consume (9649);
  - retry_run (11541);
  - pickup_helper's 10- and 15-minute expiries (10783, 10798);
  - pickup_git (10689), which expires sf_run too.
- **Other `mode = 'real'` filters:**
  - pickup_helper's replay (10809);
  - the runner's pendingActions and stalePicks (switchboard-runner/index.ts:173, 200);
  - _shared/tools/switchboard.ts:1368, which is sf_read only and harmless.
- **The runner** refuses an sf_run whose run isn't `real` at core.ts:869, the only sf_run mode check. (1046 is the
  non-sf_run /result path, and 1264 is sf_read's /sf-result.) sfRunLine (core.ts:747) builds only `run <id> …` lines.
  It keeps `{ok, exit_code, pass, checks}` on the run row (963-967).
- **The helper** (switchboard repo, helper/lib/core.mjs:541) refuses any simulation request today.
- **The extension** (bridge-core.js:387-392) drops a page line unless its kind is `run` and its first word is run,
  check or review. bridge-core.js:422 says "Never a SIMULATION line".
- **The pages:**
  - liveSource and LiveRunRoute (line 43) make any `simulation: true` request a `sim` source. That source gets the
    SIMULATION strip, no marks, no status block and "A simulation posts nothing" (s20, s23b). RunPage gates running and
    action-id on `!sim`.
  - switchboard-run-pages prefixes "SIMULATION " to a simulation's line (resultLine), except resend, which hard-codes
    `simulated: false` (core.ts:139).

### 15.2 Item a: pretend mode (blocks slice 1)

**Settled (recommendations, for Alex and the hub):**
1. **Pretend implies simulation.**
   - A request with `pretend: true` must have `simulation: true`. The queue refuses pretend without simulation.
   - So every simulation behaviour stays (strip, SIMULATION-prefixed lines, the real logs and real orgs untouched),
     and pretend adds only: consume makes the action and the run, and the run's made-up data is recorded.
   - A plain simulation, with no action, stays as it is for the design pages, /run-sim/ and the fixtures.
   - A pre-check and its data operation must agree on pretend, as they already must on simulation.
   - It also fails safe: a helper that hasn't learnt pretend refuses it as a simulation (core.mjs:541) and touches no
     org.
   - Pretend makes a live action, so Q10 ("one running per project", consume, retry and both pickups) applies to it.
     A pretend walk blocks its project's git and real runs while it runs, or for up to 15 to 30 minutes if never
     picked up. **Walk on a project code of its own.**
2. **The queue tool and runContract.**
   - requestProblems (runContract.js) refuses a non-boolean pretend, and pretend without simulation.
   - queue_switchboard_run_request passes `pretend` through to switchboard_queue_run_request, which stores it in a
     new column, switchboard_run_requests.pretend (boolean, not null, default false, with a check that pretend implies
     simulation).
   - The queue strips `pretend` from the stored request jsonb, as it strips `simulation` (11167). That way it lives
     only in the column and stays out of the fingerprint.
   - switchboard_correct_run_request lists `pretend` with `simulation` in c_set and c_words (9700, 9705), so a
     correction can never change it.
   - The mcp function imports runContract.js (_shared/tools/switchboard-runs.ts:19), so **mcp needs a redeploy**.
     switchboard-run-pages needs one too: its resend line must take `simulated` from the preview, not hard-code false.
3. **How the runner tells a pretend run apart, and keeps it off every org:**
   - consume puts `pretend: true` in the sf_run payload (`{link_id, pretend}`), so the helper knows before it reads the
     request.
   - Both pickups open the run as `mode 'pretend'`. So do all five expiry inserts (15.1) for a pretend action.
   - Every sf_run `mode = 'real'` filter becomes `in ('real', 'pretend')`, so a lost pickup reply's replay and the
     runner's stalePicks still find and close a pretend run:
     - pickup_helper's replay;
     - the runner's index.ts:173 and 200;
     - core.ts:869.
   - The runner accepts `pretend` only when the request is pretend. It refuses a real run on a pretend request, and the
     reverse.
   - get_switchboard_run returns a pretend run with its `mode`, so a reader must check it: a pretend PASS is made up.
   - Its lines start "SIMULATION " for a pretend run (`SIMULATION run <link id> done: PASS`).
   - Keeping off the orgs is the helper's and module's job (data runs thread, switchboard repo): on a pretend payload
     they make the data up and open no org connection.
     - The helper drops its simulation refusal for pretend only.
     - The made-up request may still name a real target alias. **Ask the data runs thread for a test that a pretend
       plan opens no sf connection, whatever org it names.**
     - The database side guarantees only that made-up data lands in `pretend` rows on a pretend request, never in a
       real one.
   - The evidence and outcome functions accept a `pretend` run on a pretend request (the data is made up), and keep
     refusing a plain simulation.
   - store_run_sample takes a request, not a run, so it accepts a pretend request.
   - **Order:** until s29 lands (s28 before s26's renumbering), the runner refuses a pretend result (core.ts:869).
     So s26 to s29 ship before any pretend walk.
4. **The page's Approve line on a pretend page: marked, with a SIMULATION prefix.**
   - The page is still a simulation: the strip shows, `data-switchboard-simulation` stays on the root, and the copy
     sentence says a pretend run reaches no org.
   - It also carries the s20 marks:
     - `data-switchboard-line="SIMULATION run <link id>"`, the function's reply line;
     - the link id, the action id and running;
     - ResultLine's hidden status block with Try again.
   - `data-switchboard-kind` stays `run`, and a new `data-switchboard-pretend` mark is added. The extension already
     drops a line whose kind isn't its route (bridge-core.js:387-392), so this is the smaller change.
   - **The tap rule:** every line the page makes at a click posts at the click, as on a real page. That covers
     Approve, Don't run's cancelled line, resent and reruns. The runner's later done and failed lines wait on the tile
     for Alex's tap, each starting SIMULATION.
   - liveSource and LiveRunRoute give the source `kind: 'pretend'`, and isSimulation stays true for it.
     - RunPage's `!sim` gates for the marks and the status block become "not a plain simulation".
     - The sent text "Nothing was sent… no org was touched" (RunPage.jsx:546) gets a pretend wording: "Sent to the
       desktop helper as a pretend run: its data is made up and no org is touched."
   - **Contract change for the hub and the data runs thread:** today the extension never posts a SIMULATION line
     (bridge-core.js:422). It must post a SIMULATION-prefixed run line from a page marked `data-switchboard-pretend`.
     s26: that is the data runs thread's, not plumbing's (Alex told them). The /run/ wake and tab close stay
     plumbing's (14.9).

**Conflicts with what's live:**
- **s20** said a simulation page carries no marks. Pretend is the one exception, by its kind; a plain simulation
  stays unmarked.
- **Spec 4.4** says a simulation line is "never posted". That changes with item c's spec update.
- **s21's end states** (runEnd) work as they are: a pretend run has the same status, ok, pass and summary.
- **s23b's sentence** must not say "goes to the Claude chat" without saying it is a simulation, so pretend gets its
  own sentence.
- **C1, s19c and s22** concern /approve/ only: untouched.
- **The tap rule** holds: only the Approve line posts at the click, and later lines wait for a tap.

**Files and items:**
- **Migration:** `supabase/migrations/256_pretend.sql` (the pending file, numbered at s27b, written and queued at s27c).
  - Tables: switchboard_run_requests (adds pretend) and switchboard_runs (its mode check adds pretend).
  - Functions:
    - switchboard_queue_run_request and switchboard_correct_run_request;
    - switchboard_consume_run_link and switchboard_retry_run;
    - switchboard_pickup_helper and switchboard_pickup_git;
    - switchboard_record_run_evidence, switchboard_store_run_sample and switchboard_record_run_outcome;
    - switchboard_run_preview, which returns request.pretend.

    The comments on the simulation column and on consume ("creates nothing else") change too.
  - Read: switchboard_actions, switchboard_run_links, switchboard_run_samples and switchboard_code_reviews.
  - **Ownership, settled at s26:** this thread changes switchboard_pickup_helper, switchboard_pickup_git and
    supabase/functions/switchboard-runner/ (once the runner thread's, sb3_runner-r4q, now finished).
- **Test:** `supabase/tests/sb3_pages-h6v/8_pretend_test.sql` (drafted at s27). It covers:
  - the schema: the column, its two checks, the run mode, the grants;
  - the shape: `{scenario}` accepted (40 characters too), 14 refused forms, and pretend without simulation;
  - the column check, both ways, and pretend without simulation in the columns;
  - a pre-check and data operation that disagree on pretend, both ways; differing scenario names accepted;
  - consume making an sf_run with exactly `{link_id, pretend: true}`, and the preview returning request.pretend;
  - pickup_helper opening it as pretend, and replaying it on a repeated pickup id;
  - evidence, sample and outcome accepted pretend on pretend, refused across real and pretend, both ways, and
    refused for a plain simulation;
  - a plain simulation still making no action;
  - the correction keeping the stored object (wording and a rerun kind), and dropping a real request's pretend;
  - the 15-minute expiry: retry's and pickup_git's expired run is pretend, and the resend keeps pretend;
  - O5's undo_of.request_id (below);
  - conformance.
- **Pages:** runContract.js, liveSource.js, LiveRunRoute.jsx, look.js, RunPage.jsx, CodeReviewPage.jsx, a new
  pretend.test.jsx, and switchboard-run-pages/core.ts with its test.
- **Tool:** _shared/tools/switchboard-runs.ts and its test.
- **Runner:** switchboard-runner/core.ts and index.ts with their tests (named for this thread at s26).
- **Deploys:** mcp, switchboard-run-pages and switchboard-runner, each holding db:deploy.
- **Other threads, needed before slice 1's walk:** the helper's pretend path (data runs thread) and the extension's
  pretend line (also the data runs thread's, since s26).

**Ownership (settled at s26, 2026-11-26):** Alex and the hub confirmed that this thread changes
switchboard_pickup_helper, switchboard_pickup_git and, in s29, supabase/functions/switchboard-runner/. The runner
worktree (sb3_runner-r4q) is finished. The extension's pretend line belongs to the data runs thread, not plumbing.
The data runs thread confirmed that the page's own Approve line starts with SIMULATION too ("SIMULATION run <link
id>"), as the runner's later lines do, which wait for Alex's tap.

**What the s26 draft settled** (now `supabase/migrations/256_pretend.sql`, queued at s27c):
- **Sources.** Each function is its live definition (md5 of the live body equal to the source's, checked
  2026-11-26), changed only for pretend:
  - switchboard_queue_run_request and switchboard_record_run_evidence from 252;
  - switchboard_correct_run_request and switchboard_record_run_outcome from 254;
  - switchboard_consume_run_link from 251;
  - switchboard_retry_run and switchboard_store_run_sample from 250;
  - switchboard_pickup_helper and switchboard_pickup_git from 248.
  - switchboard_run_preview (255) is no longer replaced (s26b): it returns the stored request, so request.pretend
    comes back as stored.
- **The shape (s26b, from the data runs thread):** `request.pretend = {scenario: "<name>"}`. The name is 1 to 40
  characters of a-z, 0-9, hyphen and underscore: a name only, never a path. It stays in the stored request, and so
  in the fingerprint. The s26 draft had a boolean stripped into the column; that is replaced.
- **Tables.** switchboard_run_requests.pretend (boolean, not null, default false) with two checks:
  - `switchboard_run_requests_pretend_simulation`: not pretend or simulation;
  - `switchboard_run_requests_pretend_request` (s26b): pretend = (request ? 'pretend'). So the column is true
    exactly when request.pretend is present.

  switchboard_runs_mode_valid takes pretend. New comments on the simulation, pretend and mode columns, and on
  switchboard_actions.payload (sf_run's `pretend` key).
- **The queue** refuses any other pretend: a boolean, null, a missing or bad scenario, or other keys. A `case`
  guards the key removal, which fails on a scalar, so a bad shape gets the refusal, not an SQL error. It
  refuses pretend without simulation, and a pre-check and a data operation unless both have pretend or neither does.
  The scenario names may differ.
- **The correction** lists pretend in c_words (never compared) and c_set (the chat's is dropped). Then it adds the
  stored `request.pretend` back (`v_keep`), in both of its updates. So a correction never changes the object or the
  column, and the second check holds.
- **Consume** goes on for `simulation and pretend`, as for a real request. The payload is
  `{link_id, pretend: true}`; a real request's payload is unchanged, `{link_id}` with no pretend key. It returns
  `simulated: true, pretend: true`, so run-pages builds the `SIMULATION run <link id>` line from `simulated`, as it
  does today. A real request returns `pretend: false`. A plain simulation's return is unchanged and has no pretend key.
- **Mode.** The run's mode is read from the action's payload (`payload.pretend = true` on an sf_run), never from the
  request. Consume is the only writer of that key, and the guard (248) never lets a payload change.
- **Four expiry inserts change, not five.** consume, retry_run, and the 15-minute expiry in both pickups. The
  10-minute expiry in pickup_helper fails only queued no-click actions, and an sf_run always needs a click
  (switchboard_actions_sf_run_click), so it never reaches one. It stays `real`.
- **pickup_git** hands out git only. Its replay and its own pickup stay `real`; only its expiry changes. 15.1 had the
  two pickups' snapshot lines the wrong way round: pickup_git is 10689 to 10732, pickup_helper 10783 to 10846.
- **pickup_helper** opens a pretend sf_run's run as `pretend`, and its replay finds `real` or `pretend`.
- **Evidence and outcome** take `mode in ('real', 'pretend')`. They refuse a plain simulation, as today. They also
  refuse `(run is pretend) <> (request is pretend)`, in both directions. store_run_sample refuses only a plain
  simulation.
- **The preview** is unchanged and returns `request.pretend` as stored (s26b). The page tests whether it is present.
- **record_run_evidence** rewrites the request only from the stored row (`v_req := v_row.request`), so it keeps
  pretend.
- **O5, added at s27 (the data runs thread confirmed 15.6a's proposal).** In the queue, an `undo_of.request_id` must
  be a lower-case uuid naming the caller's own request whose base page is dataop, in the same project, agreeing on
  simulation and on pretend. Only an undo may carry it. Each refusal is one sentence naming what is wrong: not an
  undo, not a uuid, not found (another user's reads as not found), not a data operation, another project, a
  simulation mismatch, a pretend mismatch. undo_of without request_id queues as before. A correction can't add or
  change it: undo_of is no kind's field, so the diff refuses it. Re-diffed against live 252: the queue differs only
  by pretend and this block.
- **s27 cold review** (one round): no drift, no SQL errors, no hole; every test 8 check passes when right and fails
  when broken. Added at its suggestion: the other direction of both undo mismatches. Noted, not changed: a
  correction may add `undo_of.request_id: null` (jsonb_strip_nulls reads null as absent), stored as given; s28's
  runContract check treats null as absent. The pickups in test 8, like tests 1 to 7, would take a real ready sf_run
  of Alex's if one existed at the run (rolled back; the check would fail and say so).
- **s27b (Alex, for O2):** the correction lists `allows` in c_words beside `diagnosis_allows`, so any correction may
  change it, as it may diagnosis_allows. Re-diffed against live 254 (md5 unchanged): the correction differs only by
  pretend (c_words, c_set, v_keep) and `allows` in c_words.
- **Number:** 256, from claims.cmd number-migration (s27b), claimed as db:migration:256. The file is
  `supabase/migrations/256_pretend.sql`, written at s27c from the pending file (identical but for its two header
  lines), after a drift check: all nine live bodies equal their sources' (md5, 2026-11-26).
- **Applied (s27d):** 256 ran as run b3f3799f-bc5c-4378-b8ec-a5fce699c45d, all 44 statements, with conformance
  "CONFORMANT — all 123 non-exempt public tables satisfy platform contract v1, and anon reaches nothing undecided."
  Checked live at s27d: all nine bodies' md5 equal 256's, the pretend column is boolean not null default false, and
  the two request checks and the three-mode run check are as written. Test 8 queued with --test (action
  f16ddab2-7097-4726-94fa-91a362ee1b48); its result is recorded when it has run.
- **The break (s27e, 2026-11-26).** Test 8's run 734bef6c-e8b2-4f76-a540-6a30bb7b518e passed its six schema checks,
  then failed at its first queue call: "operator is not unique: unknown - unknown" (42725). A plain simulated
  pre-check through the MCP tool failed the same way, so **every queue call failed** from 256 on.
  - **Cause:** 256 line 148, `(p_request->'pretend' - 'scenario')`. In PostgreSQL `-` binds tighter than `->`, so it
    parsed as `p_request -> ('pretend' - 'scenario')`, unknown minus unknown. PL/pgSQL plans an IF's whole condition
    the first time it reaches it, so the error came whether or not the request had pretend. Reproduced read-only:
    `select '{...}'::jsonb->'pretend' - 'scenario'` gives the same error.
  - **Why it was missed:** the md5 checks compare text, not behaviour; both cold reviews read the guard's logic and
    not its parse; and the migration's dry run on the approve page only creates the functions, never calls them.
  - **The other eight functions:** no other `->` lookup followed by `-`, `+`, `*` or `/`.
  - **Fix:** `supabase/migrations/257_fix_queue.sql` (numbered at s27e; written at s27f from the pending file,
    identical but for its two header lines, after a drift check: the live queue body's md5 equal to 256's): only
    switchboard_queue_run_request, with `((p_request->'pretend') - 'scenario'::text)`; comment and grants as 256. It
    ends with a smoke check that calls the function twice as a made-up user, each refused on purpose after the
    pretend check (and the undo_of check), and stops the migration on any other error. So its own dry run proves
    the fix before Approve.
  - **Lesson:** run a migration's test in a dry run before applying it, and give a migration that replaces a
    function a smoke call, so the approve page's dry run plans it.
  - **Applied (s27g):** 257 ran as run d50075fa-7153-46f7-b15f-3f8a5c2f966b (17:58:04Z to 17:58:05Z): all six
    statements ran (create function, comment, revoke, grant, the smoke check's DO block, the conformance select). The
    smoke check passed, and conformance was "CONFORMANT — all 123 non-exempt public tables satisfy platform contract
    v1, and anon reaches nothing undecided." The live queue body's md5 equals 257's. A plain simulated pre-check
    then queued through the MCP tool (request b9e6807e-993d-455c-b8a4-7336f774cb58, project h6v-sim-c).
  - **Outage:** the queue was down from 256's apply (17:45Z) to 257's (about 17:58Z), about 13 minutes.
  - Test 8 queued again with --test as action 2e163d8b-273e-428e-9a2b-9d412fda4dd9 (the first run, 734bef6c, stopped
    at the break). **It passed 59 of 59** (run d5320d47-75c9-430b-bbef-c00a3066b357). 256 and 257 are on main, and
    the db: claims were released by the Checkpoint.
- **No other function changes.** switchboard_issue_link, switchboard_cancel_run_link and the rest need nothing for
  pretend. The cold review's list of other places that read `mode` is under "s26 cold review" below.

**Steps** (revised at s26: test 8 moves to s27, so the pages step is s28 and the runner step s29):

| Step | What | Estimate |
|---|---|---|
| s26 | Draft the pretend migration, with a cold review | 30m |
| s27 | Draft test 8, and O5 in the queue, with a cold review (done) | 20m |
| s27b, s27c, s27d | gitsync if behind, number it, write and queue it, then queue test 8 | 1m + 2m + 1m |
| s28 | Pages, runContract (with O17, O2 and O5), the tool, run-pages core (and item c); tests; cold review | 40m |
| s28b | Deploy mcp and switchboard-run-pages | 5m |
| s29 | The runner's pretend handling (core.ts, index.ts), tests, deploy | 20m |

**s28 in detail** (planned at s27; the data runs thread confirmed O1, O17, O2, O5 and failed_check):
- **runContract.js** (requestProblems), with runContract.test.js:
  - pretend: absent, or exactly `{scenario}` with the queue's name rule, and only with simulation true;
  - O17: an `ids` request (selected_by.kind `ids`) must carry exactly one `details.queries` entry labelled `records`;
  - O2: a top-level `allows`, when present, is `{mode: 'frozen' | 'moving', kinds: [{kind, limit, reason}],
    integrations: {allowed, reason}, failure_tolerance: {rows, reason}}`; anything else is refused, naming the key.
    Absent stays allowed (their module applies the design's default). `diagnosis_allows` stays the sentences;
  - O5: `undo_of.request_id`, when present, is a lower-case uuid, on an undo only (the queue checks the rest).
  - Spec 4.1 and 4.6 get the three fields; EDIT_RERUNS keeps `allows` with no reruns.
- **The page drawing allows** (RunPage.jsx, under "Diagnosis allows"): the mode, one row per kind (kind, limit,
  reason), integrations allowed or not with the reason, and the failure tolerance in rows with the reason. Counts and
  short text only; a malformed `allows` draws nothing (runContract refuses it at queue time anyway).
- **The pretend page** (liveSource.js, LiveRunRoute.jsx, look.js, RunPage.jsx, CodeReviewPage.jsx for the shared
  gates): the source `kind: 'pretend'` when request.pretend is present; isSimulation stays true, so the strip and
  `data-switchboard-simulation` stay; RunPage's `!sim` gates become "not a plain simulation"; the sent sentence
  "Sent to the desktop helper as a pretend run: its data is made up and no org is touched."; and look.js's line note
  gets a pretend sentence that names a simulation (s23b's must not be used alone).
- **The marks:** a pretend page carries the s20 marks with `data-switchboard-line="SIMULATION run <link id>"`, the link
  id, the action id and running, ResultLine's hidden status block with Try again, `data-switchboard-kind="run"`, and a
  new `data-switchboard-pretend` mark. A plain simulation stays unmarked. Tests in a new pretend.test.jsx.
- **switchboard-run-pages core.ts** (and core.test.mjs): the resend line takes `simulated` from the preview, not a
  hard-coded false (core.ts:140), so a pretend resend's line starts SIMULATION.
- **The tool** (_shared/tools/switchboard-runs.ts, switchboard-runs.test.mjs): passes `pretend` and `allows` through;
  it imports runContract.js, so the new checks apply at queue time.
- **Item c:** the undo page's "No sample record here" line, and spec 4.4, section 8, 14.2 and 14.7 updated (15.4).
- **One database change O2 needs** (not in s28's files): switchboard_correct_run_request must list `allows` with
  `diagnosis_allows` in c_words, or a correction can't change it (today any change to an unknown top-level key is
  refused as a diff). Added at s27b, in 256 (Alex agreed).
- **Redeploys (s28b):** mcp (the tool and runContract) and switchboard-run-pages, each holding db:deploy. The pages
  ship with the app build.
- **Estimate:** 40m: the s25 plan's 25m, plus O17 about 3m, O2 about 10m (contract, page, tests) and O5 about 2m.

**s28 as built** (nothing deployed; s28b deploys):
- **runContract.js:**
  - requestProblems refuses a pretend that isn't exactly `{scenario}` (the queue's name rule, PRETEND_SCENARIO) and
    a pretend without simulation true.
  - O17: an Id list without exactly one `details.queries` entry labelled `records` is refused (RECORDS_QUERY).
  - O2: `allows` is checked by allowsProblems, each refusal naming its key; allowsView gives the page whole or null.
  - O5: `undo_of.request_id` must be a lower-case uuid, on an undo only.
  - The line builders (runLine, runCancelledLine, runResentLine, runRerunsLine) take a `simulated` flag that prefixes
    SIMULATION on a real link id. Called without it, every real line is as before.
- **look.js:** isPretend; the strip's second line for a pretend source ("A pretend run: the desktop helper makes the
  data up. Nothing here reaches any org."); ResultLine's `pretend` marks the line and keeps the status block, with
  PRETEND_LINE_NOTE.
- **RunPage.jsx:**
  - `marked = !sim || pretend` gates the s20 marks, so a real page's marks are unchanged.
  - `data-switchboard-pretend` sits on the project element.
  - The fallback lines carry SIMULATION on a pretend page.
  - The sent heading reads "Pretend: …", and its text "Sent as a pretend run: its data is made up and no org is
    touched. It must pick the run up within 15 minutes."
  - "Allowed" is drawn under "Diagnosis allows" (AllowsRows).
  - Item c: an open undo page with no sample says UNDO_NO_SAMPLE (runContract.js); a closed one says nothing.
- **liveSource.js:** `kindOf` (exported, and used by LiveRunRoute's ended page too) gives `pretend` for a
  simulation carrying request.pretend. A pretend request's code review source is `sim`, so CodeReviewPage is
  untouched: unmarked, with the plain strip.
- **Differences from "s28 in detail":**
  - The sent wording is a "Pretend: " heading plus "Sent as a pretend run: …", not "Sent to the desktop helper as a
    pretend run: …".
  - CodeReviewPage.jsx needed no change.
- **O17 and older requests:** an Id-list request queued before s28 without a `records` query can't be corrected
  through the tool (it runs requestProblems too) until its correction adds one. Checked at s28: all 5 live Id-list
  requests lack one (3 of them simulations), so a correction of any of them must add the `records` query.
- **simulation.js:**
  - The Id-list queries are labelled `records`.
  - Two scenarios are new: `pretend-precheck` (its source's kind `pretend`) and `dataop-allows`.
- **switchboard-run-pages core.ts:** resend reads the preview first, so its `simulated` and line follow the request
  (it was hard-coded false). Resend and cancel also return `pretend`. Approve already passed consume's `pretend` on.
- **The tool:** the schema was already a passthrough, so pretend and allows reach the database as sent; the queue
  tool lower-cases `undo_of.request_id`, as it does pre_check_request_id. mcp's queue description names the
  `records` query, allows, pretend and undo_of.request_id.
- **Tests:**
  - New: pretend.test.jsx and allows.test.jsx.
  - Added to: runContract.test.js (pretend, O17, O2, O5, the SIMULATION flag), core.test.mjs (resend, cancel and
    Approve for pretend and plain), switchboard-runs.test.mjs and mcp/index.test.mjs.

**s28b deployed** both functions on 2026-11-26, from the worktree at main's dfd260b, holding db:deploy:
- mcp at 20:42:35 local time (04:42:35Z on 11-27);
- switchboard-run-pages at 20:42:45 local time (04:42:45Z).

Live check, read only:
- The deployed mcp index.ts, downloaded to the scratchpad, is byte-identical to the worktree's. Its
  queue_switchboard_run_request description names pretend and allows. The claude.ai connector's tool list was fixed
  at session start, so the tool list was read from the deployed source.
- A POST to switchboard-run-pages /preview with no JWT and no token answers 401 `{"ok":false,"error":"unauthorized"}`,
  the function's own body, as before (no 500). The token check comes after the JWT check, so a missing token can't
  be reached without signing in; core.test.mjs covers its 400.

**s29 as built** (the runner, switchboard-runner):
- **core.ts:**
  - SF_RUN_MODES = ['real', 'pretend']. sfRunResult takes a run of either mode; it is reached only for kind sf_run.
    Every other helper kind's /result and /sf-result still require `mode = 'real'`, as before.
  - A pretend result goes through the same steps as a real one: the run row, 251's evidence, 250's sample, 254's
    outcome, the drop and the status. The runner doesn't compare the run with its request: 251 and 254 refuse a
    mismatch (55000). Evidence refused fails the run (422, retry false, the fix named); outcome refused is noted on
    the run and the reply (`outcome_refused`), as any 254 refusal is.
  - `sfRunLine(linkId, ok, pass, simulated)`: a pretend run's lines start "SIMULATION " (done: PASS, done: FAIL,
    failed, a refused report, a repeat's already). The flag comes from the run's mode; on a pickup refusal, from the
    payload's `pretend` (consume's). Called without it, every real line is byte-identical to before.
- **index.ts:** pendingActions and stalePicks take `.in("mode", SF_RUN_MODES)`, so a pretend sf_run's open run is
  owed and a timed-out one is finished. Only an sf_run ever has a pretend run, so other kinds are unaffected.
- **No org:** the runner imports only the Supabase client and postgres, and has no fetch, no Salesforce code and no
  subprocess. A pretend result's path calls only Supabase-backed deps. Keeping the helper off the orgs on a pretend
  payload is the data runs thread's (above).
- **Tests** (core.test.mjs, 7 new, 173 in all): a pretend pre-check recorded; every pretend line prefixed; real lines
  unchanged (a real run on a pretend request included); a mismatch refused by 251 (both directions) and by 254, each
  reported, not thrown; pretend taken for sf_run only; index.ts's two filters.
- **Cold review** (one round): no must-fix, and no real-run path changed. Fixed: an evidence refusal carrying 256's
  pretend-mismatch wording ("a pretend run" or "a pretend request") now names its real fix (queue the request
  again), not "reload the run page". A comment now says that pickup_helper opens the pretend run.
- **Open, for Alex:** the runner doesn't compare the run's mode with request.pretend itself; the database does.
  15.2 point 3 said the runner refuses a mismatch. So a write whose outcome 254 refuses for a mismatch is
  noted (`outcome_refused`) and still marked succeeded, as any 254 refusal is. A failed pre-check calls no checking
  function at all. The risk is low: the mode comes only from consume's payload `pretend`, set from the request, and
  248's guard never lets a payload change. A runner check would be one line in sfRunRecord, after the request read,
  ending through `final`.
- **Deployed** 2026-11-26 at 20:51:21 local time (04:51:21Z on 11-27), from the worktree at main's bdfaafe, holding
  db:deploy. The after-deploy check: unauthenticated POSTs to /queue and /result answer 401
  `{"ok":false,"error":"unauthorized"}`, the runner's own body.

The Checkpoints follow s27d, s28b and s29. Until s29 lands the runner refuses a pretend result (core.ts:869), so no
pretend walk starts before then.

**s26 cold review** (one round, against the live bodies). Its verdict on the file:
- No drift: every function matches its source except the pretend change, with the same signatures, defaults and
  grants.
- No SQL errors, and every comment matches its code.
- The table changes hold on the existing rows.
- The payload comment equals 248's text plus the pretend clause.
- The file stays inside the declared scope.

Two notes, kept as they are:
- A correction that sends `pretend` is now dropped, where before it was refused as a changed field. No live request
  has a `pretend` key in its jsonb (0 of 4, checked 2026-11-26), so nothing is lost. Since s26b the stored one is
  then put back, so the object never changes.
- A plain simulation's consume reply has no `pretend` key; the other replies have one. Readers take a missing key
  as false.

Other places that must learn pretend, all already planned:
- s29: the runner's core.ts:869 refuses a non-real run; index.ts:200 (stalePicks) and 173 (pendingActions) filter
  `mode = 'real'`. Without them a pretend run's result is refused, and a timed-out pick is never finished.
- s28: switchboard-run-pages core.ts:140 hard-codes `simulated: false` on resend. RunPage.jsx:543-546 says "Nothing
  was sent". liveSource.js has no pretend kind.

No other live SQL function reads switchboard_runs.mode.

**s26b cold review** (the revised draft, one round): no drift, no SQL errors. It confirmed:
- every shape the queue must refuse is refused;
- `pretend = (request ? 'pretend')` holds for every function that writes the request;
- keeping pretend in the request breaks nothing: the fingerprint, the pre-check comparison, the correction diff,
  requestProblems and the tool's passthrough schema;
- the live 255 preview returns it as stored.

Two comment wordings were fixed: "fails on a scalar", and "set by consume, copied by a resend". Its other findings
are the runner's core.ts:869 and index.ts:173, already in s29.

### 15.3 Item b: a pre-check that fails at the sandbox rehearsal keeps the checks that passed

- **Today:** the runner records evidence only when `ok && pass === true` (core.ts:983), and
  switchboard_record_run_evidence refuses a run that didn't pass. So a rehearsal failure records nothing, and a
  correction to the value (EDIT_RERUNS: rehearsal only) can't reuse the production reads.
- **Change:**
  - record_run_evidence accepts a finished run with `ok true, pass false` when its result says it stopped at the
    rehearsal (`failed_check: 'rehearsal'`, named by the helper). It records only the checks listed as passed, and
    never `rehearsal`.
  - The runner calls it in that case too.
  - Kept checks keep their own `passed_at`, so they still expire 24 hours after they first passed (valid until =
    oldest + 24 hours, unchanged).
  - The sample is still stored only on a full pass.
  - **The runner stores `failed_check` on the run row** next to `{ok, exit_code, pass, checks}`. It validates it in
    sfRunReportProblem (core.ts:963-967), since the evidence function reads only that row.
  - **A rehearsal failure's record also voids any rehearsal entry still in use.** Otherwise a correction that keeps
    an earlier rehearsal (`records`: count, backup, sample), followed by a rerun whose rehearsal fails, would leave
    the old rehearsal valid. The data operation would then be approvable just after a rehearsal failed.
  - The queue refuses a data operation whose pre-check has no rehearsal in use. Today it refuses only one with no
    passed checks at all (11155).
  - A refusal of this kept-checks record is noted on the run, never `final()` (core.ts:988-989). So a FAIL stays
    "finished: FAIL" (s21), not "failed".
- **Contract change for the hub and the data runs thread:** on a rehearsal failure the helper reports
  `{ok: true, pass: false, failed_check: 'rehearsal', checks: [the production checks that passed]}`.
- **Conflicts:**
  - 251's copied_from rule (a pre-check's checks back one data operation) is unchanged.
  - s21's page shows the run as "finished: FAIL", and the correction page's "Still valid" lists the kept checks.
- **Files:**
  - a migration, `_pending_sb3_pages-h6v_kept_checks.sql` (switchboard_record_run_evidence; reads
    switchboard_runs, switchboard_actions, switchboard_run_links and switchboard_run_requests);
  - test 9, `9_kept_checks_test.sql`;
  - runner core.ts:983 and its test, with Alex's naming as in a.
- **Deploy:** switchboard-runner.
- **Steps:**

| Step | What | Estimate |
|---|---|---|
| s30 | Draft the migration (evidence and queue) and test 9, the runner change, cold review | 25m |
| s30b to s30d | Number, queue, test | 4m |
| s30e | Deploy the runner | 3m |

(Renumbered at s26 from s29: item a's runner step took s29.)

### 15.4 Item c: the undo page's sample, and spec 4.4

- **Undo:** an undo has no pre-check, so store_run_sample (250:951, which needs valid evidence) can never give it a
  sample. The terminal shows a fresh sample before the count.
  - The undo page then shows a line where the sample would be: "No sample record here: an undo has no pre-check. The
    terminal shows a fresh sample before it counts."
  - Today the section is simply missing. Page only (RunPage.jsx SampleRecord, its test).
- **Spec 4.4's Simulation row** becomes: "`SIMULATION run …`: shown to copy; a pretend run's Approve line is marked
  and posted, and its later lines post on a tile tap, each starting SIMULATION". The line above it is updated to match.
  So are the other places that say a simulation never posts or never runs:
  - section 8 (line 441: "never makes a helper action, a run or a sample");
  - 14.2's skills note (around line 982);
  - 14.7 (around line 1098).
- **Conflicts:** none. Folded into s28 (the pages step, s27 before s26's renumbering), at no extra cost: about 3
  minutes.

### 15.5 Item d: more of the outcome on the page

- **record_run_outcome is shape-free** (254: any JSON object up to 64 KB, never read inside). It needs no change and
  no migration.
- **outcomeView** (runContract.js) learns three keys, and drops anything malformed, never guessing:
  - `stopped.next`: one sentence, text of at most 200 characters, shown as "Next: …";
  - `stopped.by_step`: `{step, object}`, both short text, shown as "Stopped at <step> on <object>";
  - `skipped`: `[{kind, count}]`, with kind short text and count an integer of 0 or more, shown as one row each.
  - Counts and names only: any other key, or any value inside these keys that isn't these types, is left out.
  - `stopped` is kept when any of its four keys is valid. Today it needs already_changed or saved_on_pc
    (runContract.js:704), so a `stopped` with only `next` would show nothing.
- The Outcome component in RunPage.jsx draws them. Tests go in runContract.test.js and runEnd.test.jsx.
- **Contract change:** these three keys join the outcome shape the data runs thread owns.
- **Steps:**

| Step | What | Estimate |
|---|---|---|
| s31 | Page and contract, tests, cold review | 10m |

### 15.6 Item e (slice 2, not urgent): the "Check what happened" page's line and result

- **The line:** the runner builds `check <link id> done: job <state>; <a> at goal, <b> at backup, <c> neither`
  (spec 4.4) from the helper's `{job, at_goal, at_backup, neither}` for a check page's sf_run. checkLine in
  runContract.js has the shape. Runner core.ts sfRunLine and its test, with Alex's naming as in a.
- **The result:** switchboard_record_run_outcome accepts a check page's run (today only dataop and undo), storing
  `{job, at_goal, at_backup, neither}`. The page then shows it.
  - The runner must call it: sfRunKind returns "other" for a check page (core.ts:815-821), and recordOutcome runs
    only for "write".
  - RunPage's Outcome renders only for dataop and undo (RunPage.jsx:153), so it learns check pages too.
  - Files: a migration `_pending_sb3_pages-h6v_check_result.sql` (switchboard_record_run_outcome,
    switchboard_run_requests), test 10, and the page with its test.
- **Steps:** s32 drafts both (20m), then numbering, queueing, the test and a runner deploy (8m). Planned in detail
  when slice 2 starts.

### 15.6a The data runs thread's four questions (s26b, read only; all four proposals confirmed at s27)

At s27: O5 is in the pending migration (15.2); O17, O2 and O5's runContract check are s28's; failed_check is s30's,
with the data runs thread sending `{ok: true, pass: false, failed_check: 'rehearsal', checks}`.


- **O17, an Id list's Ids.** There is no field for the Ids themselves.
  - selected_by is `{kind ids or filter, text, sandbox_text?, not_rehearsed?}` (4.1, line 166): a sentence, not a
    list.
  - details is `{run_folder, hashes, queries [{label, soql}], added_ids?}` (4.1, line 175). added_ids are Ids added by
    a correction, shown as "Added Ids" (RunPage.jsx:286-287).
  - Nothing checks details or its labels: runContract.js requestProblems (508-579) and the queue function never read
    it. RunPage.jsx:280-285 draws each query as its label and its SOQL.
  - So reading `details.queries`' query labelled `records` works today, but only by convention.
  - **Smallest addition:** fix the label as `records` in 4.1, and have requestProblems check that an `ids` request
    has exactly one such query.
- **O2, what diagnosis allows.**
  - Stored as `diagnosis_allows`: a list of sentences, or absent (4.1, line 164).
  - requestProblems refuses anything else (runContract.js:535-536). The queue stores it as sent, and a correction
    treats it as wording (c_words).
  - The page draws it as "Diagnosis allows", one sentence per line (RunPage.jsx:77-81).
  - There is no structured field. Their `details.allows` would be stored, since nothing checks details, but never
    drawn.
  - **Smallest addition:** keep `diagnosis_allows` as the sentences the page shows, and add a structured
    `allows` beside it. requestProblems would check its shape (mode frozen or moving; kinds [{kind, limit, reason}];
    integrations {allowed, reason}; failure_tolerance {rows, reason}), and the correction would treat it as wording
    with diagnosis_allows. It must not go under details, which describes the run's folder and queries.
- **O5, undo_of.**
  - Today it is `{run_tag, stopped?, changed?, deadline?, deadline_reason?}` (4.6, line 295).
  - requestProblems checks only run_tag and the deadline rules (runContract.js:541-543, 549-550). The queue function
    never reads undo_of.
  - So `undo_of.request_id` can be sent today and would be stored. Nothing checks it, nothing draws it, and nothing
    ties it to a real request.
  - **Smallest addition:** requestProblems checks that it is a lower-case uuid. The queue checks it names the
    caller's own data operation request in the same project (base_page dataop, simulation and pretend matching), as
    it does for pre_check_request_id. A correction leaves it unchanged, as it does pre_check_request_id.
- **failed_check (item b, s30).** Their shape `{ok: false, pass: false, failed_check: 'rehearsal', checks}` doesn't
  fit as it stands, for two reasons:
  - **ok false reads as failed.** The runner sets the action failed when ok is false (core.ts:1014-1015). runEnd shows
    any `ok === false` as "failed" (runContract.js:400). 15.3 asks for `{ok: true, pass: false, failed_check,
    checks}`, so the run reads "finished: FAIL", as a pre-check that ran and found a problem should.
  - **The runner drops failed_check.** It accepts the report (sfRunReportProblem, core.ts:785-806, ignores unknown
    keys), but keeps only `{ok, exit_code, pass, checks}` on switchboard_runs.result (core.ts:970-974). It also
    records evidence only when `ok && pass === true` (core.ts:983).

  **What s30 must read:** switchboard_runs.result as the runner stores it. That is `ok` true, `pass` false,
  `failed_check` exactly 'rehearsal', and `checks` the production checks that passed, never rehearsal.
  record_run_evidence reads only that row (v_run.result). So s30's runner change must:
  - validate `failed_check`;
  - keep it in the stored result;
  - call record_run_evidence for that case.

  **Ask the data runs thread to send `ok: true`** for a rehearsal that ran and failed. `ok: false` stays for a run
  that broke.

### 15.7 Totals

- **a:** about 120m of this thread's work (s27 took O5; s28 took O17 and O2), plus the helper's pretend path and the extension's pretend line (both the
  data runs thread's, settled at s26).
- **b:** about 32m.
- **c:** 3m, inside a.
- **d:** 10m.
- **e:** about 30m, later.
- **Before slice 1's walk:** a only, about 120 minutes over s26 to s29 plus three Checkpoints, and the data runs
  thread's parts.
- **s29b:** section 16 replans b, d and e with O22, O23, items 2 to 4 and the runner's mode check (16.7).

## 16. What the data runs thread asked for after s29 (s29b, 2026-11-26; a plan only)

Read against the live definitions with get_sql_read on 2026-11-26. The md5 of each prosrc:
- switchboard_correct_run_request 44d03965 (254, with 256's pretend);
- switchboard_run_preview b34e0d6c;
- switchboard_queue_run_request 76893e08 (257);
- switchboard_record_run_evidence e9893467;
- switchboard_record_run_outcome 5a69fdbc;
- switchboard_consume_run_link cd9e7672.

Live data: 5 requests, all precheck with `selected_by.kind` ids. No evidence or `changed` is stored yet.

### 16.1 O22, the correction shape: what a corrected request carries today

- **page:** `'correction'`, in the column and in request.page.
- **base_page:** a column only (precheck, dataop, undo or check), never in the request jsonb. The preview adds it to
  `request`. The helper's pickup gets the request row whole (runner index.ts runRequest, `select *`), so it reads
  `base_page` from the row.
- **version:** the column, which a correction strips from the jsonb (c_set). The preview adds `request.version`,
  and the pickup row has the column.
  - **An edit that reruns checks** (value, file, field, records, records_filter, sandbox_filter, code) moves the
    request to page `correction`. It sets version = `changed.from_version` + 1 and corrected_at.
  - **A wording or allows edit** reruns nothing. The version, page and corrected_at stay, and
    `changed.from_version` equals version. So `changed` can be on a base page.
- **changed:** `request.changed` is exactly what the chat sent as p_changed, with two keys the database adds:
  `{reason, items: [...]} || {edit_kind, from_version}`. So edit_kind is `changed.edit_kind`. It is also the
  function's p_edit_kind argument, which the database copies in.
  - The database checks only that reason is non-blank and that items is a non-empty array.
  - runContract checks `changed.edit_kind`, `changed.reason` and `changed.items` (4.1: `[{what, old, new}]`).
  - On a correction page, a later wording edit nests under `changed.wording`.
- **still_valid:** the database never stores a checked one. On an edit that reruns checks, `still_valid` is a c_run
  key that the diff ignores, so whatever the chat sends is kept unchecked. On a wording or allows edit it is
  compared, so adding one is refused. No live request has one. The truth is `evidence`:
  - Each entry is `{check, org, passed_at, run_id, commit?, voided?}` (record_run_evidence).
  - A correction marks the checks it reruns `voided: true`.
  - A newer pass of the same check voids the older entry.
  - "Still valid, not run again" = the entries not voided whose passed_at is at or before `corrected_at` (a column;
    the preview also returns `request.corrected_at` and `request.evidence`).
    runContract's statusFromEvidence already builds `changed.still_valid` this way for a correction page, as
    `[{check, passed_at}]`. With no corrected_at it keeps every entry in use.
- **After the reruns pass,** record_run_evidence moves the page back to base_page and keeps `changed`.

**Proposal: no database change.**
- Read page, base_page and version (from the pickup row, or the preview's request), and changed.edit_kind,
  changed.reason and changed.items.
- Derive still_valid from evidence and corrected_at, by statusFromEvidence's rule.
- Their `changed.still_valid` is then a derived view, never a field anyone sends.
- If they would rather not derive it, the preview could return it, as one line in a function we replace anyway. Not
  planned unless they ask.

### 16.2 Items 2 to 4: filter fields, the filter rule, the simulation cutoff

- **Contract (4.1):**
  - `selected_by` is `{kind: "filter", text, sandbox_text?, not_rehearsed?}`, unchanged from today.
  - **details.queries:**
    - A filter request has exactly one query labelled `records`, the production filter, as O17 does for ids.
    - It has exactly one labelled `sandbox records` when selected_by.sandbox_text is present, and none otherwise.
    - An ids request with a `sandbox records` query is refused.
- **The filter rule:**
  - **What it checks:** requestProblems checks the WHERE clause of the `records` and `sandbox records` SOQL, not
    selected_by.text. text is the page's sentence (simulation.js: "created in the last 30 days, with no campaign").
  - **What it allows:** comparisons `<field> <op> <value>` joined by AND only.
    - op is one of = != < <= > >=.
    - value is a quoted string, a number, true, false, null, or an ISO date or datetime.
    - No OR, NOT, IN, LIKE, INCLUDES or EXCLUDES, no brackets, and no relative date literal (LAST_N_DAYS:30,
      TODAY), since a moving filter changes the count between the pre-check and the write.
  - **The parser:**
    - It reads the WHERE clause only, stopping at ORDER BY or LIMIT.
    - It skips quoted strings, so an AND inside quotes isn't a join.
    - It takes `<>` as `!=`, and field paths with dots (`Account.Name`).
    - It accepts an unquoted ISO date or datetime as a value, which Salesforce takes only against date fields; the
      run's own query checks the type.
  - **Refusals:** each one names its fix ("Fix details.queries "records": only comparisons joined by AND …").
  - **Where it runs:** runContract only, as O17. The queue function doesn't read details.
- **simulation.js:**
  - FILTER_SOQL's `CreatedDate = LAST_N_DAYS:30` becomes `CreatedDate < 2026-11-20T00:00:00Z`.
  - The filter queries are labelled `records` (and `sandbox records` where sandbox_text is), and the texts say
    "created before 20 November 2026".
  - The 45-day correction scenario becomes a moved cutoff, and not_rehearsed ("The 30-day limit on CreatedDate.")
    becomes "The CreatedDate cutoff.".
- **Files:**
  - runContract.js and runContract.test.js;
  - simulation.js and simulation.test.js;
  - mcp/index.ts and index.test.mjs (the description names the labels and the rule).
- **Deploy:** mcp, which imports runContract.js. No table or SQL.
- **The data runs thread's answers (s30):**
  - the rule checks the WHERE clause of the `records` and `sandbox records` SOQL, not selected_by.text. It refuses
    OR, IN, LIKE, brackets, NOT and relative dates (LAST_N_DAYS, TODAY, YESTERDAY, THIS_ and LAST_ literals and the
    like);
  - `sandbox records` is required whenever selected_by.sandbox_text is present, and refused when it isn't;
  - the five live ids requests are untouched (filter only).
  - They accepted the O22 answer (16.1) as written: no preview change.

### 16.3 Item e, the check line and the check result

- **The runner:**
  - sfRunKind gains `check`: the link's approval (link.action_id) on a request whose base_page is check. Consume sets
    action_id for a check page's Approve (it is not a rerun), so 254's link test already passes.
  - The body may carry `check: {job, at_goal, at_backup, neither}`, on a check run only; it is refused on any other
    kind.
    - `job` is Salesforce's job state: Queued, Preparing, Processing, Holding, InProgress, Completed, Failed or
      Aborted, or `none` for a small run with no job. Letters only (the data runs thread's answer, s30; built in
      s32, and the database's shape check in s31 takes the same list).
    - at_goal, at_backup and neither are whole numbers, 0 or more, at most MAX_QUERY_COUNT.
    - No other key.
  - On ok true, `check` is required. The runner stores `{check: {...}}` through switchboard_record_run_outcome,
    before the status, as a write's outcome is (refusals noted, a network error retried).
  - **Runner changes this needs:**
    - recordOutcome is gated on `kind === "write" && body.write`, and learns the check kind with `body.check`;
    - sfRunReportProblem checks `check`'s shape only once the kind is known (after the link and request read), so
      the check moves after the read;
    - FINAL_FIX and the notes name the check page.
  - The line comes from runContract's checkLine(linkId, check, simulated): "check <link id> done: job <job>; <a> at
    goal, <b> at backup, <c> neither", starting "SIMULATION " for a pretend run.
  - checkLine gains the `simulated` flag, as runLine did at s28.
  - The runner imports runContract.js as the mcp tool does (`../../../src/switchboard/runs/runContract.js`).
  - A failed check run keeps `run <link id> failed`.
- **The database:** record_run_outcome allows base_page check, beside dataop and undo.
  - On a check request, the outcome must be exactly `{check: {job, at_goal, at_backup, neither}}`, with job matching
    the runner's rule and three non-negative integers, else 22023.
    - The shape check runs once the request is read, before the `outcome_run_id = p_run_id` early return. So a bad
      outcome is refused even on a run that already has one.
  - The 55000 wording changes from "only a data operation or undo" to "… or a check".
  - dataop and undo are unchanged.
  - Every other rule stands: a finished real or pretend run, its link's approval, not expired, the pretend match, and
    one outcome per request.
- **The page:** RunPage's Outcome learns the check page (RunPage.jsx:153 draws only dataop and undo). It shows the
  job state and the three counts.
- **Files:**
  - runner core.ts and core.test.mjs;
  - runContract.js and its test (checkLine);
  - RunPage.jsx with a test;
  - the migration (16.7) and test 9 (16.7).
- **Tables:** switchboard_run_requests (outcome columns), read: switchboard_runs, switchboard_actions,
  switchboard_run_links.
- **Deploys:** switchboard-runner; mcp only if runContract's change lands in the same step.

### 16.4 O23, interrupted.request_id on a check page

- **Contract (4.6):** `interrupted.request_id` is optional on a check page: the data operation the interrupted run
  was.
- **runContract:**
  - a lower-case uuid;
  - refused on any page but check, as O5's undo_of.request_id is.
  - The tool lower-cases it, as it does undo_of.request_id.
- **The queue** (switchboard_queue_run_request), beside 257's undo_of block, and with the same error forms:
  - It must name the caller's own request (P0002 if none).
  - That request's base_page must be dataop.
  - It must be in the same project.
  - Simulation and pretend must match.
  - The check page's `operation.object` and `operation.kind` must equal the data operation's, and so must
    `operation.field` when the data operation has one: an insert, delete or undelete has none (23514, naming both
    sides). A check page with no operation is refused, naming what to add.
- **A correction** can't change it. interrupted is in neither c_words nor c_run, so any difference is refused by the
  diff.
- **Files:** runContract.js and its test; _shared/tools/switchboard-runs.ts and its test; mcp/index.ts and its test;
  the migration and test 9.
- **Tables:** switchboard_run_requests, read.
- **Deploy:** mcp.

### 16.5 The runner's own mode check (from s29)

- **The check:** sfRunRecord, right after the request is read: if `(r.mode === 'pretend') !== (request.pretend ===
  true)`, then a final refusal. The reply is 422 with retry false; the line is "run <link id> failed", with
  SIMULATION on a pretend run; the fix is PRETEND_MISMATCH_FIX.
  - `final()` today drops a write's sample and calls recordOutcome, so the mismatch takes its own path, or a flag
    on `final()`. That path finishes the run and fails the action, and calls neither.
- **What it covers:** every kind, a failed pre-check and a write included. The database's 55000 stays the backstop.
- **Tests:**
  - both directions refused before any evidence, sample or outcome call;
  - s29's mismatch tests move to the database backstop: the fakes' request agrees, and the evidence or outcome fake
    still throws 55000.
- **Files:** runner core.ts and core.test.mjs.
- **Deploy:** switchboard-runner. No table.

### 16.6 How each database change is proven before Alex approves it (the lesson of 256)

- **The test file first:** test 9 (`supabase/tests/sb3_pages-h6v/9_slice2_test.sql`, run with --test; it replaces
  15.3's `9_kept_checks_test.sql`) is drafted
  and cold-reviewed with the migration, before the migration is queued.
  - It covers item b's kept checks (15.3), O23's refusals and acceptance, item e's outcome on a check request, and
    the unchanged dataop and undo outcomes.
  - It is one self-undoing block that returns its checks as one row (CLAUDE.md).
- **The smoke check:** the migration ends with a DO block that calls each replaced function past its changed lines.
  So the approve page's dry run fails if any of them doesn't parse or run.
  - **switchboard_queue_run_request.** It sets the JWT claims as 257 does and keeps 257's two cases. It adds a check
    page with `interrupted.request_id` 'not-a-uuid', caught only as check_violation with O23's message. It also adds
    the queue part of item b (15.3).
  - **switchboard_record_run_evidence and switchboard_record_run_outcome.**
    - **Setup:** inside an inner begin … exception block, as Alex (as test 6 does), it queues a pretend check
      request, issues and consumes its link, and inserts a finished pretend run.
    - **Outcome:** it calls record_run_outcome with a bad `{check}` first, expecting 22023, then a valid one,
      expecting recorded true.
    - **Evidence:** a second setup gives a pre-check request with rehearsal evidence in use, a link, and a finished
      run with `failed_check: 'rehearsal'`. It calls record_run_evidence, which reaches the voiding lines. It also
      reaches the queue's "no rehearsal in use" refusal (15.3).
    - Only the queue, consume and the preview read auth.uid(); outcome and evidence use the run's user_id.
    - **Undo:** it ends by raising a sentinel, caught by name, so every row it made is undone even on the real run.
  - Then `select public.platform_check_conformance()`.
- **The dry run is the proof.** Alex approves only after the approve page's dry run is clean, which it can't be if a
  smoke call fails. After applying, test 9 runs with --test.

### 16.7 One migration, and the step breakdown from s30

Item b (15.3) already planned a migration replacing switchboard_record_run_evidence and the queue. O23 and item e
add the queue and switchboard_record_run_outcome. So there is **one migration**,
`supabase/migrations/258_slice2.sql` (drafted as `_pending_sb3_pages-h6v_slice2.sql`, numbered at s31b):
- it replaces switchboard_queue_run_request (b's part, O23), switchboard_record_run_evidence (b),
  switchboard_record_run_outcome (e) and, from s31b, switchboard_correct_run_request (16.9);
- grants as today, revoked from public and anon;
- the smoke check, then conformance.

Its db: items, claimed at the step that queues it:
- db:fn:switchboard_queue_run_request;
- db:fn:switchboard_record_run_evidence;
- db:fn:switchboard_record_run_outcome;
- db:table:switchboard_run_requests.

| Step | What | Estimate |
|---|---|---|
| s30 | No database. Runner mode check (16.5), filter fields, rule and cutoff (16.2), O23's runContract and tool part (16.4), checkLine's flag; tests; cold review; claim db:deploy, deploy mcp and the runner | 35m |
| s31 | Draft the one migration (b, O23, e) and test 9; cold review of both against the live bodies | 40m |
| s31b | gitsync if behind, drift check, claim the db: items, number it, write it, queue it | 4m |
| s31c | After Alex approves (on a clean dry run): queue test 9 with --test, check it | 3m |
| s32 | Runner: item b (15.3) and item e's check kind, body, outcome and line; RunPage's check outcome; item d (15.5); tests; cold review; claim db:deploy, deploy the runner | 35m |

That totals about 117 minutes, plus Checkpoints after s30, s31c and s32. s30 can ship before the migration:
- O23 in runContract alone refuses only malformed ids;
- the queue's check of the named request waits for s31.
Item e's runner side waits for s32, after the slice 2 migration accepts a check page.

**s29b cold review** (one round, against five of the six live bodies; its read budget ran out before evidence,
which s29b had read in full).
- **The one must-fix, fixed:** 16.1 said version is always one up from from_version. A wording or allows edit
  keeps it.
- **Should-fixes, all taken:**
  - still_valid is compared on a wording edit;
  - the outcome's shape check comes before its early return;
  - the runner's recordOutcome gate, the kind-aware shape check and the 55000 wording;
  - O23 compares field only when the data operation has one;
  - the mode check skips final()'s drop and outcome;
  - the evidence smoke test's own setup;
  - db:deploy in s30 and s32;
  - one name for test 9;
  - the filter parser's details and the not_rehearsed wording.
- **Confirmed:** consume sets action_id on a check page's Approve, and O23 matches 257's codes. interrupted can't be
  changed by a correction.

### 16.8 s30 as built (2026-11-27), deployed

- **16.5, the runner's mode check** (core.ts sfRunRecord):
  - right after the link and request are read, before the report's shape check, so before any evidence, sample,
    drop or outcome call: `(r.mode === 'pretend') !== (request.pretend === true)` fails the run.
  - The reply is 422, retry false, status failed, the line "run <link id> failed" (SIMULATION on a pretend run), and the
    error "refused by the runner: a pretend run on a real request — <PRETEND_MISMATCH_FIX>" (or the other way round).
  - `final(…, touch = false)` skips the drop, the outcome and the write reply. The run row gets `{exit_code?,
    refused: 'mode', ok: false}`; on a retry of a run already finished, only its summary changes.
  - s29's mismatch tests now test the database backstop: the fakes agree on mode, and 251's or 254's 55000 is still
    reported.
- **16.2, the filter** (runContract.js):
  - A filter needs exactly one `records` query, and one `sandbox records` exactly when sandbox_text is set (refused
    otherwise); an ids request with `sandbox records` is refused; a blank sandbox_text is refused.
  - `filterQueryProblem(label, soql)` checks each one's WHERE clause, to ORDER, LIMIT, GROUP, OFFSET, FOR or WITH. It
    refuses OR, NOT, IN, LIKE, INCLUDES and EXCLUDES and brackets, there or after the end keyword; WITH other than
    SECURITY_ENFORCED, USER_MODE or SYSTEM_MODE (WITH DATA CATEGORY); a relative date in a value's place only (so
    `Last_Name__c` is a field); and anything not `<field> <op> <value>`. Quoted strings are one token.
  - `SELECT Id FROM Gift__c WHERE CreatedDate < 2026-11-20T00:00:00Z AND Status__c = 'Open'` is accepted (tested).
  - simulation.js: FILTER_SOQL's cutoff is `CreatedDate < 2026-11-20T00:00:00Z`; the four filter scenarios carry
    `records` (and `sandbox records` with sandbox_text), the texts say "created before 20 November 2026", and the
    records_filter correction moves the cutoff to 22 November.
  - **Deferred to s32:** precheck-filter-differs keeps not_rehearsed "The 30-day limit on CreatedDate.", because
    RunPage.test.jsx:72 pins it and wasn't in s30's scope. correction-sandbox-filter has "The CreatedDate cutoff.".
- **16.4, O23's runContract part:** interrupted.request_id is a lower-case uuid on a check page only. The tool
  lower-cases it on the queue, and on a correction both undo_of.request_id and interrupted.request_id (so a capitalised
  echo isn't refused by the database's diff). The queue's check of the named request comes in s31.
- **checkLine(id, check, simulated = false):** SIMULATION on a pretend check run; a real line is unchanged.
- **mcp:** queue_switchboard_run_request's description names the filter labels, the AND rule and
  interrupted.request_id.
- **Cold review** (one round): no must-fix. Both should-fixes taken: the clause's tail is checked, and the mode
  check keeps a finished run's result. It confirmed no real run's line changed and the live ids requests are untouched.
- **Tests:** runner 175, _shared/tools 975, mcp index 56 and tables 1, switchboard folder 605, app 3892 (7 skipped),
  scripts 77; the build compiles.
- **Deployed** holding db:deploy, from e97de96 with main's commits present: mcp at 06:18:03 and switchboard-runner
  at 06:18:08. Without a token, mcp, /queue and /result answer 401.

### 16.9 s31 to s31d: the slice 2 migration (258) and test 9 (2026-11-27; 258 applied, test 9 queued)

Files: `supabase/migrations/258_slice2.sql` (the pending draft until s31c) and
`supabase/tests/sb3_pages-h6v/9_slice2_test.sql`.

- **Bases:** live md5s are unchanged since s29b. The bodies in 257 (queue) and 256 (evidence, outcome) hash to
  them, so each new body is that file's, changed only for these items. A diff of each body shows nothing else.
  interrupted is in neither c_words nor c_run of switchboard_correct_run_request, so its diff refuses any change to
  interrupted.request_id (test 9 proves it). s31b replaces that function too, for field and value (below).
- **Item b, evidence:**
  - `v_failed` = ok true, pass false and failed_check `"rehearsal"`, coalesced to false.
  - failed_check on any other result is 23514.
  - A failure skips the "did not pass" refusal; listing a rehearsal is 23514; empty checks are still 23514.
  - `v_void` (the run's checks, plus rehearsal on a failure) drives both the newer-evidence refusal and the voiding,
    so an older failure never voids a newer rehearsal.
  - The reply gains `rehearsal_failed`. The runner reads no field of evidence's reply and only passes it on, so the
    new key changes nothing.
- **Item b, queue:** after the copy, the data operation is refused when no rehearsal is in use among the copied
  checks (23514).
- **O23, queue:** after the undo_of block, with the same codes:
  - interrupted.request_id is refused off a check page, and when not a lower-case uuid;
  - P0002 when it isn't the caller's;
  - refused when its base_page isn't dataop, or the project, simulation or pretend differ;
  - refused with no operation;
  - then one 23514 names each of object, kind and field (field only when the data operation has one), both sides.
- **Item e, outcome:**
  - base_page check joins dataop and undo, with the new 55000 words.
  - On a check, the shape check comes right after that gate, before the simulation, pretend and once-per-run lines:
    exactly `{check: {job, at_goal, at_backup, neither}}`, job in the nine states, counts matching `^[0-9]{1,9}$`
    (22023). It sits inside a case on jsonb_typeof, so the key removal never meets a scalar.
- **Expressions checked before review:** the outcome shape, v_failed, v_void and the diff format were each run with
  get_sql_read on literals (15 outcomes and 8 results). All gave the intended answer.
- **Smoke check (section 5 since s31b)**, inside the migration:
  - 4a: 257's two cases, as a made-up user.
  - 4b: as Alex, on pretend requests in smoke-slice2 projects, made, linked and approved through the functions,
    with runs inserted by hand (no pickup). It ends with a sentinel that undoes everything.

| Call | Reaches |
|---|---|
| evidence, failed_check on a pass | v_failed, the failed_check refusal |
| evidence, rehearsal listed on a failure | the new pass test, the rehearsal refusal |
| evidence, the failure | v_void, the newer test on it, the voiding, the reply's rehearsal_failed |
| queue, data operation on that pre-check | the copy and the no-rehearsal refusal |
| outcome on the pre-check's run | the new base-page refusal and its words |
| queue, interrupted.request_id on a dataop | the off-check refusal |
| queue, 'not-a-uuid'; a random uuid; a pre-check's id | the uuid test; the lookup and P0002; the base_page refusal |
| queue, other project; real check; plain-simulation check | the project, simulation and pretend refusals |
| queue, no operation; another object, kind and field | the operation refusal; the three comparisons and the diff message |
| queue, the matching check | every condition in the block, to the insert |
| outcome, a bad job | the gate passing a check, the shape refusal |
| outcome, a good check; then a bad count on that run | the update; the shape refusal before the once-per-run return |
| correction (s31b), a field edit on the check page | the new base-page test and its refusal, its % argument |
| correction (s31b), a value edit on the check page | the same test and refusal, for the other kind |
| correction (s31b), a field edit on the data operation | the new test passing a non-check page, to the version raise |

- **Test 9:** one self-undoing block returning one row, in test 8's style. It covers:
  - item b's failure, each refused form, the newer rehearsal, the full pass, a records correction that stays a
    correction, and the queue refusing and accepting;
  - O23's acceptance (field skipped for a delete), interrupted without request_id, 19 refusals, and the correction
    refusing a change or removal;
  - item e's 19 refused shapes, each of the nine jobs, already, a bad shape after one is kept, the pretend and plain
    simulation rules, the pre-check refusal, and the dataop and undo outcomes unchanged;
  - 256 and 257's rules, the grants, the comments, and conformance.
- **Cold review** (one round, against the live bodies; md5s rechecked): no must-fix. It confirmed:
  - unchanged lines are byte-identical;
  - every new jsonb `-` or `?&` is guarded;
  - the smoke check executes every changed statement, catches only by SQLSTATE and words, and undoes everything;
  - no Q10 lock is hit;
  - each test 9 check passes against this draft.
  Taken:
  - the "already" reply carries `rehearsal_failed` too;
  - test 9's correction checks assert 23514 and the wording edit's words;
  - interrupted.request_id on an undo is refused;
  - 999999999 is accepted.
  Left: "(none)" on both sides when one has JSON null (cosmetic); no other-user or dataop-correction-rerun case.
- **Answered at s31b (Alex: yes):** a `field` correction on a check page passed switchboard_correct_run_request's
  diff, so a check could be corrected off the interrupted data operation's field. The migration now also replaces
  switchboard_correct_run_request (256's, live 44d03965). Right after the unknown-kind check, on base_page check, a
  field or value edit is refused with 23514: "a check page's operation must stay the interrupted data operation's,
  so a % edit is refused; queue a new check instead." Every other page's corrections are unchanged; a diff against
  256 shows only that block and the comment's new clause.
  - Smoke: three calls (the table above).
  - s31b cold review (one round, against live 44d03965): no must-fix. It confirmed the diff, the parse
    (`=` and `in` bind tighter than `and`; a null base_page is false; a null kind is refused earlier), and that each
    smoke call and test 9 check passes. Kept as is: the refusal comes before the request-shape checks, so a malformed
    field or value edit on a check gets this sentence first, still 23514. The tool passes the words through and
    matches on none.
  - Test 9: field and value refused on the check, the check unchanged; a wording edit on it still made; field and
    value edits on a pre-check still made; the comment and grants.
- **Number:** 258, from claims.cmd number-migration at s31b (claimed as db:migration:258). The file is
  `supabase/migrations/258_slice2.sql`, written at s31c from the pending one.
- **s31c:** the db: items were claimed (db:fn ×4, db:table:switchboard_run_requests; db:migration:258 from s31b). The
  drift check after the gitsync found no new migration, and all four live md5s still matched the bases (44d03965,
  76893e08, e9893467, 5a69fdbc). `258_slice2.sql` was written from the pending file; a diff shows only the
  header's first two lines changed. The pending file was deleted under its claim, and 258 was queued (action id in
  the s31c report).
- **Applied (s31d):** Alex approved 258 as run 04cb994c-b322-48de-9231-7c6ca496d162, ok: all 19 statements,
  including both smoke-check DO blocks (4a, 257's cases; 4b, the slice 2 calls, undone). Conformance: "CONFORMANT —
  all 123 non-exempt public tables satisfy platform contract v1, and anon reaches nothing undecided."
  - Live md5s after the run, each equal to its body in 258: queue 934acd07, evidence 5548ba77, outcome 3b5e3903,
    correction 47ae4fc0.
  - Test 9 queued with --test as action adf5d443-59ce-4c17-874e-3ddded6e0882 (one run, undone): run
    2eec7697-6214-4e16-9b07-44f123f84bb2 passed 47 of 47. The Checkpoint after it carried 258, test 9, the spec and
    the progress file into main and released the db: claims.

### 16.10 s32 as built (2026-11-27); the runner's deploy waits for its deno.json

- **Item b, runner (core.ts):**
  - sfRunReportProblem(body, kind) takes `failed_check: "rehearsal"` only on a pre-check, with ok true, pass false,
    non-empty checks, no rehearsal among them and no sample. Each other form is a 400 refusal naming the fix, before
    any evidence call.
  - The run row keeps failed_check, and switchboard_record_run_evidence is called for such a result.
  - The line is "run <link id> done: FAIL" (contract 4.4), with SIMULATION on a pretend run. ok false stays "run
    <link id> failed".
  - A refused kept-checks record is noted on the run ("kept checks refused (code): …"), never final(). A network
    error is retried (503). The sample is stored only on a full pass, as before.
- **Item e, runner:**
  - sfRunKind gains `check`: the link's action_id on base_page check.
  - A check run reports `check: {job, at_goal, at_backup, neither}` instead of pass. Its shape is runContract's
    checkResultProblem: the nine job states, counts 0 to 999,999,999, nothing else, as 258's outcome rule.
  - It is required when ok is true and refused otherwise. pass, checks, failed_check and sample are refused on a
    check (from the cold review), and check is refused on any other kind.
  - A wrong shape is refused before anything is stored: final() with touch false, so no outcome, evidence, sample or
    drop call; the run row gets `{exit_code?, ok: false}`.
  - A good check goes on the run row and, as `{check}`, through switchboard_record_run_outcome. 258's refusals are
    noted, as a write's are.
  - The line is checkLine's: "check <link id> done: job <job>; <a> at goal, <b> at backup, <c> neither" (counts
    with thousands separators), with SIMULATION for a pretend run. A repeat answers it from the run row. A failed
    check keeps "run <link id> failed".
  - The runner imports checkLine and checkResultProblem from src/switchboard/runs/runContract.js, as mcp's tools do.
- **Page (runContract.js, RunPage.jsx):**
  - checkOutcomeView draws only an exact `{check}`: "What the check found", the job ("no job (a small run)" for
    none) and the three counts.
  - outcomeView adds stopped.next (one line, at most 200 characters), stopped.by_step ({step, object}, each at most
    80) and skipped ([{kind, count}]). A stop with only next now shows. Counts and names only; anything malformed is
    left out.
  - Two simulation scenarios: run-stopped-detail and check-finished-outcome.
- **The deferred rewording:** precheck-filter-differs's not_rehearsed is "The CreatedDate cutoff.", and
  RunPage.test.jsx matches.
- **No real run's line changed.** A test pins the pre-check PASS, FAIL and failed lines, the write's, and the
  repeat's.
- **Tests:**
  - runner 184 of 184 (19 new or changed for s32);
  - switchboard folder 618, full app suite 3905 (7 skipped);
  - scripts 77; tools and mcp index 70;
  - the build compiles.
- **Cold review** (one round): one must-fix.
  - runContract.js imports codeDiff.js, which imports the bare package `diff`. switchboard-runner/deno.json maps
    nothing (mcp's maps `"diff": "npm:diff@5.2.0"`), so the runner would fail to load under Deno.
  - Node finds `diff` in node_modules, so the tests can't catch it.
  - The fix is that one line in switchboard-runner/deno.json. The claims guard refused the edit: the file wasn't in
    the plan, and it is unclaimed.
  - **So the runner is not deployed;** the live runner is still s30's.
  - Other confirmations: no real run's line changed; a wrong-shape check is refused before anything is stored; the
    rules agree with 258; retries behave.
  - Its should-fix (refusing pass, checks, failed_check and sample on a check) is taken.
- **For the helper:** a check page's run must now send check, not pass. Until the helper does, a check page's run
  fails with a 400 naming the fix.

**s32b (2026-11-27):**
- **deno.json:** switchboard-runner/deno.json now maps `"diff": "npm:diff@5.2.0"`, as mcp's does, claimed at s32b.
- **Deployed** holding db:deploy, with main's commits present: switchboard-runner at 07:53:01 (924 kB). An
  unauthenticated POST to /result answers 401 `{"ok":false,"error":"unauthorized"}`, the runner's own body, so it
  boots under Deno with the runContract import.
- **Run pages behave like git links** (Alex's decision, for the data runs thread's extension 1.2.45):
  - Nothing posts into the chat at Approve. The extension wakes the helper from the page's marks without posting
    and closes the tab; the only chat line is the result, from the tile.
  - ResultLine gains `wake`, set on the run page's Approve, rerun, reruns and resent lines. They carry new notes:
    - WAKE_LINE_NOTE: "Nothing goes to the Claude chat from here: the desktop helper has been told. The result line
      comes from the tile when the run ends, and this tab closes by itself."
    - PRETEND_WAKE_LINE_NOTE: the same, for a pretend run, with "Its SIMULATION result line…".
    - SIM_WAKE_LINE_NOTE, on a plain simulation (from the cold review): "A simulation sends nothing. On a real page
      nothing goes to the Claude chat from here either…".
  - Wake lines have no "Copy this line for the chat" button.
  - Unchanged: every mark (data-switchboard-line and -link-id; the page's -running, -action-id, -pretend, -project
    and -kind) and the hidden status block with its Try again. Cancel ("Don't run") keeps REAL, PRETEND and
    SIM_LINE_NOTE and its copy button.
  - The review and approve pages are unchanged: CodeReviewPage passes no `wake`, and ApprovePage has its own line.
- **Tests:**
  - pageMarks and pretend pin the new notes and the missing button, on Approve and on the reruns line;
  - a new test pins Cancel's note, button, line and status block;
  - two RunPage tests matched the old note's last word.
  - Results: runner 184, switchboard folder 619, full app suite 3906 (7 skipped); the build compiles.
- **Cold review** (one round): no must-fix. It confirmed that the marks, the status block, Cancel, and the review and
  approve pages are unchanged. Its should-fixes are taken: the plain simulation's note, and pinning the reruns
  line.

## 17. Slice 2's last two asks: O18 kept TEST records, O24 the delete page (s33, 2026-11-27; a plan only)

The data runs thread's slice 1 walk passed clean on our pages, wording and runner (switchboard 93baaa7, extension
1.2.45). This part plans its two remaining slice 2 asks against the live definitions read at s33.

| Function | live md5 (prosrc) | latest file |
|---|---|---|
| switchboard_queue_run_request | 934acd07 | 258 |
| switchboard_consume_run_link | cd9e7672 | 256 |
| switchboard_correct_run_request | 47ae4fc0 | 258 |
| switchboard_record_run_outcome | 3b5e3903 | 258 |
| switchboard_record_run_evidence | 5548ba77 | 258 |
| switchboard_run_preview | b34e0d6c | 255 |
| switchboard_retry_run | eeab7c9b | 256 |

Pages are listed in five places in the database: the two check constraints on switchboard_run_requests (page,
base_page), queue's page list and count rule, consume's count rule, outcome's base page list, and correction's
write gate. Retry and preview are page-neutral except "no expiry for an undo". The run pages edge function's routes
name no page, so they need no change.

### 17.1 O18, keeping TEST records

**The request.** `keep_test_records: true` may be sent on a pre-check page only (base page precheck). Only the
value true; false or absent means the rehearsal deletes them as today. Elsewhere it is refused (23514, queue; and
runContract's requestProblems). It needs a rehearsal org (role rehearsal, sandbox). A correction can't add, drop or
change it: correction already refuses any key outside its kind's table, so this needs only a test.

**The step.** With keep_test_records, the step list carries `keep_test` instead of `delete_test`. Its text (agreed
at s34): "Keep the TEST records in the sandbox for later." (`delete_test` is refused alongside keep_test_records, and
keep_test without it.) The rule is checked at queue and again by correction: steps are in correction's c_run, so a
rehearsal-rerunning correction could otherwise swap keep_test back to delete_test (cold review).

**The result.** A pre-check's result may carry `kept_test_records: {count, sandbox}`:
- count a whole number, 1 to 999,999,999; sandbox a string equal to the request's rehearsal org alias; nothing else;
- only on a pre-check run (kind pre-check) of a request with keep_test_records true; refused otherwise;
- allowed with ok true, pass true or false (a FAIL, failed_check rehearsal included; see question 1).

**The runner (core.ts).**
- sfRunReportProblem validates it (a 400 naming the fix, before anything is stored), given the request.
- The run row keeps it: result becomes `{ok, exit_code?, pass?, checks?, failed_check?, kept_test_records?}`.
- Then it calls a new service-role function, `switchboard_record_kept_test_records(p_run_id)`, which reads only the
  run row, as evidence does. A refusal is noted on the run ("kept TEST records refused (code): …"), never final();
  a network error is retried, and a missing function (not yet deployed) is noted, not retried, as
  OUTCOME_MISSING_CODES are.
- It is called **before** the evidence block, which can return early through final() or a 503 retry; a call after
  it would orphan the records (cold review).
- The line is unchanged.

**The database (new column, new function).**
- `switchboard_run_requests.kept_test_records jsonb` (null, or a list), with a column comment. Each entry is
  `{run_id, run_tag, count, sandbox, recorded_at, deleted_by}`, where run_tag is the request's run_tag when the run
  was recorded (a correction may change it), and deleted_by is the delete request's id once its write ran (17.2),
  or null.
- A list, not one object, because a correction that reruns the rehearsal keeps a second set from the same request.
  The delete page deletes every entry not yet deleted, and their counts sum to the count it expects (question 3).
- The function refuses a run that is:
  - not finished;
  - not the pre-check run (by 251's rule: the link's pre-check or its rerun);
  - on a request without keep_test_records true;
  - malformed;
  - for a sandbox that isn't the request's rehearsal org;
  - a plain simulation;
  - a pretend/real mismatch, as evidence refuses.
  One entry per run; a repeat returns already true. It does **not** copy evidence's refusals for a voided link, an
  older version or a run finished before the last correction: the records exist in the sandbox either way.
- The run row's result is pruned after 30 days, so the request column is the durable record.

**The page.**
- preview adds `request.kept_test_records` (from the column) and `run.kept_test_records` (from the run's result,
  when well formed).
- The status line on a pre-check page, after runEnd's word: "N TEST records kept in <sandbox>." Commas in N, one
  record singular. It is taken from the run, or from the request's entry for that run once the result is pruned.
- The pre-check page's "Sandbox rehearsal" banner says "TEST records are created and changed, and kept for later.
  Nothing else changes." when keep_test_records is true (s34).

**How a delete page finds it.**
- Claude reads the pre-check's run with get_switchboard_run (result.kept_test_records), or the request.
- It queues the delete request naming that pre-check (test_data_of.request_id) with counts.expected equal to the sum
  not yet deleted.
- The queue takes the count and the sandbox from the column, never from the chat's word for them; 17.2 lists the
  checks.

### 17.2 O24, the "Delete sandbox test data" page

**The request**, the data runs thread's stand-in:
- page and base_page `delete_test_data`;
- `test_data_of: {request_id, run_tag}`;
- `orgs: [{alias, org_type: sandbox, role: target}]`, exactly one;
- `operation: {kind: "delete", object, object_label}`;
- `counts.expected`;
- steps `find_kept_test`, `type_count`, `delete_kept_test`, `confirm_gone`, in that order;
- the usual headline, problem, side_effects and run_tag.

No selected_by: find_kept_test finds them by the run's marker (question 4).

**The page (runContract.js, RunPage.jsx, look.js, simulation.js).**
- PAGES gains delete_test_data, and GROUPS has `delete_test_data: ['Sandbox clean-up']`.
- Our wording for the four steps, all org sandbox:

  | Step | Text |
  |---|---|
  | find_kept_test | "Confirm <sandbox> is a sandbox, then find the TEST records the pre-check kept, by the Ids saved on your PC. Any already gone are counted and listed." |
  | type_count | "You type the number of TEST records the terminal finds; anything else stops with nothing deleted." (the delete page's own; dataop and undo keep theirs) |
  | delete_kept_test | "Delete those TEST records, and only those. A record that isn't a TEST record stops the run with nothing deleted." |
  | confirm_gone | "Confirm none of them is left." |

  (As built at s34, after the data runs thread's answers 4 and 5: the helper finds them by the Ids on the PC, and
  the typed count is the number found, so nothing on the page promises it equals the kept sum.)
- Banners: the sandbox banner only, "This deletes up to N TEST records. Nothing else changes."; the count sentence
  "This deletes up to N TEST records of <object label> in <sandbox>." There is no production banner, and the page
  refuses to draw if any org is not its one sandbox target.
- Approve label: "Delete the TEST records in SANDBOX".
- Undo line: "Undo: none. Deleted TEST records are not restored; the rehearsal made them."
- countSentence and the count box as an undo's are, from counts.expected. The page sends it with Approve.
- No 24-hour clock (it has no evidence of its own): the page never reads expired. pageExpired and preview's expired
  already give false when there is no evidence, so no change is needed there.
- The outcome is drawn by outcomeView, as a write's.
- Two simulation scenarios: delete-test-data, and delete-test-data-pretend.
- requestProblems for the page:
  - the four steps exactly;
  - one sandbox target org;
  - kind delete;
  - counts.expected a whole number of 1 or more;
  - test_data_of.request_id a lower-case uuid;
  - test_data_of.run_tag set;
  - no selected_by, undo_of, interrupted, pre_check_request_id or keep_test_records.

**The database (one migration).** Each place that lists pages:
- **Constraints:** page and base_page gain delete_test_data (drop and re-add both, in the same migration).
- **queue:**
  - The page list gains it, and the count rule (`v_page in ('dataop', 'undo')`) gains it, from counts.expected.
  - test_data_of is checked as undo_of.request_id is, and refused on any other page. The id must be a lower-case
    uuid naming the caller's own request (else P0002), and then each of these is a 23514 refusal naming what's wrong:
    - base page precheck;
    - same project;
    - simulation and pretend matching;
    - test_data_of.run_tag equal to that request's run_tag;
    - at least one kept entry not yet deleted (s34, answer 3: every kept set of the pre-check, whatever its run_tag);
    - counts.expected equal to the sum of those entries' counts, and no counts.total (queue's v_total reads total
      first);
    - every one of those entries' sandbox equal to the one org's alias;
    - that org's org_type sandbox and role target, and there is no other org.
  - It also refuses another delete_test_data request for the same pre-check that is approved and not finished.
- **consume:**
  - The count rule gains delete_test_data (p_count must equal total_count).
  - At Approve it checks again that the entries are still undeleted and that the sum still equals total_count. A
    rerun deletes them or keeps more, so a stale page is refused (55000, "the kept TEST records changed; queue a new
    delete page").
  - It re-checks that the one org is a sandbox.
  - It refuses when another delete request for the same pre-check has a used link whose run did not fail without
    starting, as 256 refuses a pre-check that already backed a write (cold review: the queue's check alone goes
    stale).
  - Rerun mode is already refused with no evidence; nothing to add.
- **retry:** replaced too. A resend re-checks the stale sum, the sandbox and the second-page rule, as consume does:
  after 15 minutes a stuck delete no longer counts as live, so the pre-check could be rerun in between.
- **outcome:**
  - The base page list gains delete_test_data, shape-free as a write's.
  - When a delete page's outcome is recorded from a run with result.ok true and pass true, it sets deleted_by on the
    pre-check's entries named in the delete request's `test_run_ids` (below), in the same transaction, after the
    delete request and its link, then the pre-check (no lock cycle).
- **correction:** every edit but wording and allows is refused on a delete_test_data page ("queue a new delete
  page"). After a write, those are refused too: the write gate's `base_page in ('dataop', 'undo')` gains
  delete_test_data.
- **preview:** `expired` stays false (no evidence); it adds the new column on a delete page. No other change.

**The runner.**
- sfRunKind maps base_page delete_test_data to `write`. Its result is a data operation's (`write`), so outcomeOf,
  recordOutcome and writeReply apply unchanged, and the line is sfRunLine's, as a write's.
- sfRunReportProblem refuses kept_test_records and failed_check on it, as on any write, and requires `write` when ok
  is true on a delete page: without it no outcome is recorded, so deleted_by would never be set (cold review).
- Nothing is recorded today, because sfRunKind calls it "other"; this fixes that.

**Production.** The guarantee is layered:
- the queue refuses any org that isn't the one sandbox target;
- consume re-checks it;
- the page draws no production banner and refuses to draw with a production org;
- the helper runs only against `orgs[0].alias`.

Every database layer checks org_type as the chat declared it (cold review, must-fix). So the helper must also
confirm the org really is a sandbox (Organization.IsSandbox) before find_kept_test, and stop with nothing changed
if not. That is a stated helper requirement (question 8). The runner never runs Salesforce, so it adds nothing
here.

**test_data_of: the right field?** Yes. It follows undo_of and interrupted (`<what it is>_of: {request_id,
run_tag}`), and the database checks it the same way. Two changes to the stand-in:
- the count and sandbox are never taken from it (they come from the column);
- the run ids it deletes are kept at queue time in a new column, `switchboard_run_requests.test_run_ids uuid[]`,
  not in the request JSON. In the JSON a wording correction would have to echo them, and the diff would refuse
  anything else (cold review). The outcome marks exactly those.

### 17.3 Contract changes (spec part 4)
- **4.1 request:**
  - keep_test_records (pre-check only);
  - page delete_test_data with test_data_of {request_id, run_tag};
  - step codes keep_test, find_kept_test, delete_kept_test and confirm_gone.
- **4.4 result:** kept_test_records {count, sandbox} on a pre-check; a delete page reports write, as a data operation
  does.
- **4.5 lines:** none new.
- **mcp:** the queue tool's description names keep_test_records and test_data_of. The tool (switchboard-runs.ts)
  lower-cases test_data_of.request_id, as lowerIds does for undo_of.

### 17.4 Files, database items, deploys, tests

| Step | Files | Database / deploy |
|---|---|---|
| s34 | runContract.js (PAGES, GROUPS, STEPS, countSentence, bannerLines, the count readers, requestProblems), RunPage.jsx (the "nothing expires" line, the outcome list, PHASE_HEADERS), liveSource.js (countMismatch), look.js, simulation.js and their tests (runContract, RunPage, simulation, liveSource, pageMarks, pretend) | none |
| s35 | `supabase/migrations/_pending_sb3_pages-h6v_slice2b.sql`, `supabase/tests/sb3_pages-h6v/10_slice2b_test.sql`, the spec | none (drafted, not queued) |
| s35b | the numbered migration (number-migration), the pending file deleted | db:table:switchboard_run_requests; db:fn: queue, consume, retry, correct, outcome, preview, record_kept_test_records; queued |
| s35c | test 10 queued with --test | md5 check of the replaced functions |
| s36 | switchboard-runner core.ts and core.test.mjs; _shared/tools/switchboard-runs.ts and its test; mcp/index.ts and index.test.mjs | db:deploy: switchboard-runner and mcp, after the migration is live |

**The migration**:
- the two columns (kept_test_records, test_run_ids) and their comments;
- both constraints (`switchboard_run_requests_page_check` and `_base_page_check`, names confirmed live);
- queue, consume, retry, correct, outcome and preview replaced;
- the new function, with `revoke all … from public, anon` and `grant execute … to service_role`.

Then a smoke DO block that calls every replaced function past each changed line and is undone with a sentinel
exception caught by name, as in 258. It covers:
- a keep_test_records request, accepted and refused;
- a kept record and a repeat;
- each test_data_of refusal;
- a delete page's consume with the right and the wrong count, and a stale sum;
- its outcome setting deleted_by;
- a correction refused;
- preview reading both new keys.

It ends with `select public.platform_check_conformance()`.

**Test 10** (`supabase/tests/sb3_pages-h6v/10_slice2b_test.sql`): every smoke case as a numbered check, plus:
- a real/pretend mismatch at each function;
- a second delete page refused while one is approved;
- the new function refused for authenticated;
- the constraints refusing an unknown page;
- 258's check page and test 9's interrupted rule still passing (one each, unchanged).

It returns a result row from a block that undoes itself, and is drafted and cold-reviewed with the migration at s35
before either is queued.

### 17.5 Step breakdown and estimates (from s34)

| Step | What | Estimate |
|---|---|---|
| s34 | Page and contract: keep_test_records, kept status line, the delete page, its simulations; tests | 35m |
| s35 | Draft the migration and test 10, with the smoke check; cold review | 45m |
| s35b | Claims, gitsync, drift check, number, write, delete pending, queue | 12m |
| s35c | md5s after the apply, queue test 10 | 8m |
| s36 | Runner (kept_test_records, delete kind), tool, mcp; deploy both; boot check | 35m |
| s36b | Checkpoint (Alex), then the data runs thread's slice 2 walk | Alex |

s34 can ship before the database. Until s35b is applied, a delete page can't be queued (the constraint refuses it),
so only simulations show it. Two cautions:
- mcp imports runContract.js, so any thread's mcp deploy after s34 ships its new request rules early. That is
  harmless: the database still refuses the page.
- Today's queue stores keep_test_records as sent, and today's runner drops kept_test_records. So the helper must
  not honour keep_test_records until s36 is deployed, or the records are kept with no record of them.

### 17.6 Questions for the data runs thread (answered at s34; answers and changes in 17.7)
1. **When kept_test_records comes:**
   - on pass and on a FAIL (failed_check rehearsal included)?
   - on ok false, when the run broke after creating them, and with what count?
2. **The step:** is it right that keep_test replaces delete_test in the step list, and is our wording right?
3. **Reruns:** a correction that reruns the rehearsal with keep_test_records makes a second set. Does
   find_kept_test find both by one run tag, and is the delete page's count their sum?
4. **The marker:** how are kept TEST records marked (the run tag in a field, the name)? Our find_kept_test text says
   "by its run tag".
5. **Partly deleted:** if find_kept_test finds fewer than expected (some deleted by hand), does the run stop with
   nothing changed, as type_count does? That is our plan. And does ok true mean all were deleted, so deleted_by is
   set on every entry?
6. **The result:** the delete page's result is `write` with the same keys as a data operation's. Is anything else
   needed (for example `{deleted}`)? Its line is a write's "run <link id> done: …".
7. **Which runs a page deletes:** the queue keeps the run ids itself (a column, not in the request), taking the
   undeleted entries with test_data_of.run_tag. Any objection? Could the helper delete by the record ids it kept on
   the PC, rather than by the marker alone?
8. **Production:** will the helper confirm Organization.IsSandbox before find_kept_test, and stop with nothing
   changed if it is false? Every database check reads org_type as the chat declared it.
9. **Timing:** please don't honour keep_test_records until s36 (runner and mcp) is deployed.

**Cold review (s33, one round):**
- Four must-fixes, all taken:
  - the IsSandbox requirement (question 8);
  - run_tag kept on each entry;
  - correction re-checking the keep_test step rule;
  - run ids in a column, not the request.
- Should-fixes taken:
  - the runner's call before the evidence block;
  - write required on a delete page, and deleted_by on pass true;
  - consume's and retry's second-page and stale-sum re-checks (db:fn:retry added);
  - the missed page lists in RunPage, liveSource and runContract;
  - counts.total refused;
  - the ordering cautions;
  - allows named in the correction rule.
- It confirmed:
  - the routes name no page;
  - with no evidence, nothing ever reads expired;
  - consume already refuses rerun mode;
  - the fingerprint is unaffected;
  - the lock order has no cycle;
  - the constraint names.

### 17.7 The data runs thread's answers (s34, 2026-11-27), and what they change

1. **When:** kept_test_records comes on a pass (the TEST records kept) and on done: FAIL at a rehearsal step when
   the request keeps them (the records left in the sandbox), never on ok false. So the runner records them on the
   item b path (failed_check rehearsal) too, as 17.1 planned; ok false with kept_test_records is refused.
2. **The step:** keep_test replaces delete_test; "Keep the TEST records in the sandbox for later." is right (built).
3. **Reruns:** each run that keeps records adds its own set. The delete page deletes every kept set of its
   pre-check, and its count is their sum.
   - **Change:** the queue sums every undeleted entry of the pre-check. It no longer filters by run_tag;
     test_data_of.run_tag is still checked as the pre-check's own.
4. **The marker:** the helper keeps the kept records' Ids on Alex's PC (rehearsal-ids.csv), and find_kept_test reads
   exactly those. It stops with nothing deleted if any isn't a TEST record. Record Ids never go to the database;
   run ids are enough on our side (built: find_kept_test's text says "by the Ids saved on your PC").
5. **Fewer found:** this is not a stop.
   - Records already gone are counted as already gone and reported, and the typed count is the number found.
   - ok true with pass means every record found was deleted and confirmed gone.
   - Only a non-TEST record or a non-sandbox org stops the run with nothing deleted.
   - **Change:** the page promises "up to N" and says the terminal asks for the number it finds (built).
   - Approve still sends the request's count (the kept sum), which consume checks; the typed number is the
     terminal's.
   - deleted_by is set on ok true and pass true, as planned.
6. **The result:** exactly a data operation's write (as planned).
7. **Run ids:** enough (test_run_ids, as planned).
8. **Production:** the helper confirms Organization.IsSandbox on the real org before find_kept_test, and stops if
   not. find_kept_test's text says so.
9. **Timing:** they won't honour keep_test_records until s36 is deployed.

### 17.8 s34 as built (2026-11-27): the page and contract side; no database change, no deploy

**runContract.js:**
- PAGES gains delete_test_data, with DELETE_TEST_PAGE, DELETE_TEST_STEPS and GROUPS ['Sandbox clean-up'].
- PHASE_HEADERS gains "Delete sandbox test data".
- STEPS gains keep_test, find_kept_test, delete_kept_test and confirm_gone.
- `stepDef(code, page)` gives the delete page its own type_count (sandbox, "the number … the terminal finds"). Every
  other page keeps STEPS.type_count unchanged. groupedSteps, requestProblems, afterApproveLines and touches read
  through it.
- requestProblems:
  - keep_test_records, true only, on a pre-check or its correction;
  - keep_test exactly when it is set, and never delete_test with it;
  - a correction that reruns the rehearsal may list keep_test in delete_test's place;
  - test_data_of only on the delete page.
- requestProblems on the delete page:
  - one sandbox target org;
  - kind delete;
  - test_data_of {lower-case uuid, run_tag};
  - counts.expected of 1 or more, and no counts.total;
  - no selected_by, undo_of, interrupted, pre_check_request_id, sample or undo;
  - the four steps, in order.
- The delete page's wording:
  - whatChanges, countSentence and bannerLines (the sandbox only, "up to");
  - approveLabel, undoLine, afterApproveLines, countDetail ("Up to N") and selectedByText.
- rerunRequest ends with keep_test on a keeping request.
- `keptTestLine(r, run)`: "N TEST records kept in <sandbox>." on a pre-check or correction page.
  - It sums every well-formed set not yet deleted, per sandbox.
  - It falls back to the run's own kept_test_records.
- `deletePageOrgProblem(r)`.

**RunPage.jsx:**
- The kept line on the status line (run-kept-test).
- No "Checks valid until" line on a delete page.
- No sample record on a delete page, and its outcome is drawn as a write's.
- A delete page with any org but its one sandbox target is not drawn (run-error), so it offers no Approve.

**liveSource.js:** countMismatch covers the delete page.

**simulation.js:** precheck-keep-test, precheck-keep-test-two-sets, delete-test-data and delete-test-data-pretend.

**Unchanged:**
- every existing page's marks, lines and wording;
- the delete page's marks and lines are the run page's own: kind run, running and action id, `run <link id>` with
  the wake note; SIMULATION and pretend on the pretend scenario.
- look.js needed no change.

**Tests:**
- runContract, RunPage, pageMarks, pretend, liveSource and simulation each gain s34 tests.
- Results:
  - switchboard folder 654;
  - full app suite 3941 (7 skipped);
  - scripts 77;
  - runner, tools and mcp index 254 (they import runContract.js);
  - the build compiles.

**Cold review (one round):**
- The must-fix is taken: keptTestLine fell back to the run's set when every recorded set was deleted, so a cleaned-up
  pre-check still read "kept". The run's set is now used only when the database has recorded none.
- Should-fixes taken:
  - keep_test_records needs a rehearsal sandbox org;
  - a keeping pre-check must list keep_test;
  - the kept line sits right after the phases (how the run ended), as 17.1 says.
- Noted, not changed:
  - rerunSteps and CHECK_STEPS.rehearsal still name delete_test. Whoever builds a keeping pre-check's correction
    steps swaps in keep_test; the correction page's check allows it.
  - A delete page's correction reads "doesn't belong on a correction page" rather than "queue a new delete page".
    The database refuses those edits (17.2).
  - lowerIds lower-cases test_data_of.request_id only from s36, so until then an id in capitals is refused.
- It confirmed:
  - no existing page's marks, lines or wording changed;
  - STEPS.type_count is untouched;
  - nothing promises that the typed count equals the kept sum;
  - the RunPage guard comes after every hook;
  - the mcp and runner imports are unchanged.

### 17.9 s35: the slice 2b migration (259) and test 10 (2026-11-27; 259 written and queued at s35c)

**s35b:** the worktree was level with main (0 commits behind). `claims.cmd number-migration` gave **259**. The file
will be `supabase/migrations/259_slice2b.sql`, and both db:migration:259 and that path are claimed. The numbered file
isn't written yet: s35c writes it from the pending file, which stays until then.

**s35c:**
- **Drift check:** none. Main had not moved, there was no new migration, the six live md5s were as tabled below, and neither the columns nor the new function existed yet.
- **Claims:** db:table:switchboard_run_requests, plus db:fn for queue, consume, retry, correct, outcome, preview and record_kept_test_records, each claimed on its own. db:migration:259 was already held.
- **The file:** 259_slice2b.sql was written from the pending file with Write. A diff shows only the header comments changed (lines 1, 2, 4 and 26: the number, and the smoke check's section number). The pending file is deleted.
- **Queued** with sql-queue.mjs as a schema change, no --expect: action id **5309be01-b801-4361-b404-52fc7f36617c**. The dry run on the approve page runs the smoke check, so a failure there blocks Approve. Queued is not applied.
- **md5s the bodies should have once 259 is applied** (prosrc, from the file):

  | Function | Expected md5 |
  |---|---|
  | queue | d9110f25 |
  | consume | e38d6625 |
  | retry | 81cd3939 |
  | correct | 8d964aea |
  | outcome | 5a4197b7 |
  | preview | 97ee0731 |
  | record_kept_test_records | 4caec3c3 |

  s35d checks them. (s35e replaced queue's, consume's and retry's: see below.)

**s35e: the dry run failed, and the fix.**
- **What happened:** the approve page's dry run of 5309be01 failed with "failed at statement 8: syntax error at end of input". Nothing was applied, and Alex chose Don't run.
- **Not the splitter:** run over the file, the runner's own splitStatements (switchboard-runner/core.ts) gives 37 statements:
  - statement 7 is the base_page constraint, `alter table … add constraint switchboard_run_requests_base_page_check` through `check (base_page in (…, 'delete_test_data'))`;
  - statement 8 is the whole queue function, 438 lines, from `create or replace function public.switchboard_queue_run_request(p_request jsonb)` to its closing `$$`;
  - statement 9 is its `comment on function`.
  
  258, the control, splits into its 19 as before.
- **The cause:** a PL/pgSQL rule.
  - `IF <condition> THEN` reads the condition only up to the first `THEN` that isn't inside parentheses.
  - The new delete page check began `if case when jsonb_typeof(…->'orgs') = 'array' then jsonb_array_length(…) else 0 end <> 1`. So PL/pgSQL took the condition to be `case when jsonb_typeof(…) = 'array'`.
  - CREATE FUNCTION checks each expression, and that one ends mid-CASE: "syntax error at end of input".
  - The same line was in consume and retry (statements 12 and 16), which would have failed next.
  - Every earlier CASE in an IF sat inside parentheses (`coalesce(case …)`), so 256 to 258 never hit this.
- **The fix:** parentheses around each of the three CASEs, `if (case … end) <> 1`.
  - That is three lines in three bodies, and the logic is the same.
  - A check of all 255 IF and ELSIF conditions in 259 (and all of test 10's and 258's) now finds none cut short.
  - A check of all 202 RAISE statements finds every placeholder count matching its parameters.
- **New expected md5s:**

  | Function | Expected md5 |
  |---|---|
  | queue | e9327477 |
  | consume | 6817a1b0 |
  | retry | 3e73b331 |

  The other four are as above: correct 8d964aea, outcome 5a4197b7, preview 97ee0731, record_kept_test_records 4caec3c3.
- **The lesson:** before queueing a migration, run the runner's splitStatements over it and check that each statement starts and ends where it should. Then check each PL/pgSQL IF, ELSIF and RAISE the way PL/pgSQL compiles them:
  - no CASE at the top level of a condition;
  - placeholders equal to parameters.
  
  Neither the splitter nor the smoke check can catch a parse error in a body, because CREATE FUNCTION fails before the smoke check runs. The approve page's dry run is the first place it shows.
- **Requeued:** action **6068885d-4db3-4b4b-807b-c6f42fd8b1d6**. The old action, 5309be01, stays cancelled.

**s35d: 259 is applied; test 10 is queued.**
- **The apply:** run **8ca554d1-826e-48af-b0b3-d1fb6f8a9884** (action 6068885d) was ok, all 37 statements including the smoke DO block. Conformance: "CONFORMANT — all 123 non-exempt public tables satisfy platform contract v1, and anon reaches nothing undecided." Alex's diff of the requeued file against the cancelled one showed only the three IF lines changed.
- **Live md5s:** all seven match the expected ones:

  | Function | Live md5 |
  |---|---|
  | queue | e9327477 |
  | consume | 6817a1b0 |
  | retry | 3e73b331 |
  | correct | 8d964aea |
  | outcome | 5a4197b7 |
  | preview | 97ee0731 |
  | record_kept_test_records | 4caec3c3 |

- **Columns and constraints:** kept_test_records is jsonb and test_run_ids is uuid[]. Both page constraints now list delete_test_data.
- **Test 10, checked before it was queued:**
  - the runner's splitter gives 2 statements (the DO block, 434 lines, and the result select), as test 9's does;
  - its one IF condition and its one RAISE check clean.
  - Queued with --test: action **7f57eae0-85b2-49f2-83bb-0f1f42809dc4**. I didn't change test 10.

**s35f: test 10's first run failed, through the test's own fault.**
- **The failure:** run a3e0fd1e-5ed2-4eb7-be21-f307d7224b8c stopped with "operator does not exist: integer - text[]" after 53 checks passed, the last being kept_refusals_store_nothing.
- **The cause:** the next check, kept_pass_recorded, had `(v_kept->0 - array[...])`. That parses as `v_kept -> (0 - array[...])`, the 256 trap, since `-` binds tighter than `->`. 259's smoke check had already passed through switchboard_record_kept_test_records, so the database was fine.
- **The fix:** `((v_kept->0) - array[...])`. Nothing else in that check changed.
- **The search:** I searched both files for an arrow (`->` or `->>`) followed by `-`, `+`, `||` or `#-` with no brackets. That line was the only hit, and 259 has none.
- **Rechecked:** test 10 still splits into 2 statements, and its IF and RAISE check clean.
- **Requeued** with --test: action **33f3e475-143b-48b9-b0fa-3f098d2d95f7**.
- **The lesson, added:** before queueing, also search the file for an arrow followed by arithmetic (`->x -`, `->x +`) and bracket the lookup. `||` and `#-` share `->`'s precedence and group left to right, so they are safe, but bracketing them costs nothing.

**Files:**
- `supabase/migrations/259_slice2b.sql` (written at s35c from the pending draft, which is deleted);
- `supabase/tests/sb3_pages-h6v/10_slice2b_test.sql`.

**Sources.** Each replaced body is its live one, md5 of prosrc checked at s35:

| Function | Source | Live md5 |
|---|---|---|
| queue | 258 | 934acd07 |
| consume | 256 | cd9e7672 |
| retry | 256 | eeab7c9b |
| correct | 258 | 47ae4fc0 |
| outcome | 258 | 3b5e3903 |
| preview | 255 | b34e0d6c |

A diff of each body against its source shows only these old lines changed:
- queue: the page list and its words, the count rule, and the insert's columns and values;
- consume: the count rule;
- correct: the write gate;
- outcome: the base-page list and its words, which keep 258's phrase;
- preview: the request and run object ends.

Everything else is added.

**The migration:**
- **Columns:** `kept_test_records jsonb` (null or a list, a column check) and `test_run_ids uuid[]`, each with a comment. register_table isn't needed, since the table is registered and its grants cover new columns.
- **Constraints:** both page constraints are redrawn with delete_test_data.
- **queue:**
  - keep_test_records: true only, on a pre-check, with a rehearsal sandbox, keep_test and no delete_test. keep_test without it is refused on any page.
  - A delete page:
    - no counts.total;
    - its count is required;
    - one sandbox target org, kind delete;
    - test_data_of: a lower-case uuid and a run_tag;
    - the caller's own pre-check, locked, in the same project, with simulation and pretend matching and the same run tag;
    - every undeleted kept set summed and equal to counts.expected, each kept in that sandbox;
    - no other delete page for that pre-check approved and unfinished.
  - The sets' run ids go into test_run_ids.
- **consume:**
  - the count rule covers the delete page;
  - at Approve, the org is re-checked, the pre-check is locked (after the request and its link), and the undeleted sets must still be exactly test_run_ids, with their sum the page's count, in that sandbox;
  - after the project lock, the second-page backstop.
- **retry:** the same re-checks before the resend, and the second-page backstop after the project lock.
- **correct:**
  - The write gate covers the delete page.
  - A delete page takes wording and allows only.
  - The corrected steps keep the keep_test rule: no delete_test when the request keeps its records, no keep_test when it doesn't.
  - keep_test_records and test_data_of stay outside c_words and c_run, so the diff refuses any change to them.
- **outcome:**
  - The base-page list gains delete_test_data.
  - On a delete page's run with ok true and pass true, the pre-check's sets in test_run_ids get deleted_by. A failed run marks nothing.
- **preview:**
  - request.kept_test_records, only when the column is set;
  - run.kept_test_records, only when the result carries an object.
  
  No other request's or run's preview changes.
- **New, `switchboard_record_kept_test_records(uuid)`, service_role only:**
  - It records on a pass, or on a FAIL with failed_check rehearsal (17.7 answer 1); never on ok false.
  - kept_test_records must be exactly {count 1 to 999,999,999, sandbox}, and the sandbox must be the request's rehearsal org.
  - The run must be the link's pre-check or rerun, on a base-page precheck request with keep_test_records true. Pretend and real must match; a plain simulation is refused.
  - It records once per run. Unlike evidence, it still records on a voided link, an older version, or a run finished before a correction.
- **switchboard_record_run_evidence is not replaced.** The kept sets have their own function, which the runner calls before evidence, so the rehearsal-failure path needs nothing there.

**The smoke check** (section 8, as Alex, real requests in smoke-s2b projects, undone by a sentinel). It makes 57 calls:

| Part | Function | What it reaches |
|---|---|---|
| 8a | queue | the page list; each keep_test_records refusal; the accepted keeping pre-check (null test_run_ids) |
| 8b | queue | every delete page refusal, in order, down to "nothing kept" |
| 8c | new function | unknown, unfinished, ok false, FAIL not at the rehearsal, a count of 0, pretend on real, another sandbox, a pass recorded, the repeat, a FAIL at the rehearsal as a second set, a pre-check that keeps nothing |
| 8c | preview | both new keys |
| 8d | queue | the wrong sum, another sandbox, an accepted page with two run ids |
| 8e | correct | a records edit on a delete page; a wording edit made; delete_test on a keeping pre-check; keep_test on a data operation |
| 8f | consume | the count, a stale sum, another sandbox, another org; an Approve through every new line |
| 8g | queue | a second page while one runs |
| 8g | new function | a delete page's run |
| 8h | retry | a resend through every new line; a stale sum; another sandbox; another org |
| 8i | outcome | a pass marking three sets deleted; a pre-check's run refused in the new words |
| 8i | correct | refused after the write |
| 8i | preview | neither key on a delete page |

Five refusal bodies are not raised; only their conditions are evaluated:
- the new function's not-sf_run, no-link and plain-simulation refusals;
- the second-page refusal in consume and in retry, which the project lock always refuses first.

**Test 10:** one self-undoing block in test 9's style. It returns {all_passed, passed, total, failed, checks}. It covers:
- **O18:**
  - every queue rule;
  - every refusal of the new function and every shape it refuses;
  - one set, two sets and three sets summed, including one recorded after a correction;
  - a pretend pre-check's pretend run;
  - the preview's keys, and their absence on a request or run without them;
  - a correction that can't drop keep_test_records or swap in delete_test, and that keeps keep_test on a rehearsal rerun.
- **O24:**
  - every queue refusal, an accepted page with three run ids, and a second page refused while one runs;
  - consume refusing the wrong or a missing count, a stale sum, another sandbox and another org, then approving;
  - retry resending, then refusing a stale sum, another sandbox and another org;
  - outcomes: ok false and pass false mark nothing, pass marks exactly its four sets, and the repeat returns already;
  - corrections: records refused, test_data_of refused, wording made, and everything refused after the write;
  - after deletion, a new page finds nothing, and a set kept since is the next page's whole count;
  - a pretend page accepted, and a plain simulation on a pretend pre-check refused.
- **The rest:**
  - both constraints and the column check;
  - 256's pretend shape, 257's undo_of, 258's check field edit and the outcome on a pre-check still holding;
  - grants, columns, comments;
  - conformance.

**Cold review** (one round, against the live definitions): two must-fixes, both taken.
- `switchboard_actions_guard` keeps created_at on every update. So the smoke check's and the test's "make the delete page's action old" did nothing, and the first retry would have failed both of them, the migration's dry run included.
  - Both now give the action an expired_not_picked_up run, as the 15-minute expiry writes one.
  - The smoke check first deletes its 8g run on that action. Otherwise the preview's newest-action tie (both actions are created at now()) could pick the 8g run's kept_test_records.
- Should-fixes taken:
  - a malformed step put a null into v_codes, which skipped the keep_test refusals. Nulls are now removed, in the queue and in correct.
  - the rehearsal sandbox's alias may not be another org's alias on the same request (for example the production target's). A delete page later trusts that alias as a sandbox.
  - the sandbox match treats a null sandbox as a mismatch.
  - Test 10 gains a check for each.
- Confirmed:
  - each body differs from its source only where intended;
  - precedence is safe, with every jsonb_array_length behind a type check;
  - the run inserts match the live columns;
  - every message, sqlstate and sum matches;
  - there is no lock-order cycle;
  - the grants are as intended.
- The database still trusts org_type as declared, so the helper's IsSandbox check (17.7 answer 8) remains the real guard against production.

### 17.10 s36b: the runner, tool and mcp side (2026-11-27; deployed at s36c)

**s36c (deploy):**
- **Deployed** holding db:deploy, with main's commits present: switchboard-runner and mcp, both "Deployed Functions." by 14:39:11. `functions list` shows both active and deployed from this worktree: switchboard-runner version 24, mcp version 234. Before the deploy, `git merge-base --is-ancestor main HEAD` was true and the worktree was 0 commits behind. db:deploy was released, and `claims.cmd status` lists no db: claim.
- **Boot:** both answer an unauthenticated POST with their own 401 (verify_jwt is false on both, so the gateway didn't answer): the runner's /result with `{"ok":false,"error":"unauthorized"}`, mcp with `Unauthorized`. Neither shows a boot error.
- **Not proved live:** mcp's tools list with the new descriptions. It needs Alex's OAuth token, and this session's Alfred connector doesn't list the run page tools. index.test.mjs's "LOADS and REGISTERS" test and the s36b description test prove them in the built code. A tools list from a fresh Claude chat would prove them live.

Test 10 passed 101 of 101 (run 82a13037-c20f-45b4-852c-3213c212b2a8). 259 and test 10 are on main.

**switchboard-runner (core.ts, index.ts):**
- **The report check:** sfRunReportProblem takes the request. kept_test_records must be exactly {count, sandbox}:
  - count a whole number from 1 to 999,999,999;
  - sandbox one of the request's rehearsal sandboxes;
  - only on a pre-check whose request has keep_test_records true;
  - only with ok true and pass true, or pass false with failed_check rehearsal.

  Anything else is a 400 naming the fix. On a check page it is one of the keys refused, and on a write "is reported only by a pre-check's run".
- **The run row** keeps kept_test_records.
- **The kept-records call:** switchboard_record_kept_test_records(run_id) is called after the run row is finished and before the evidence, so an evidence refusal or retry can't orphan the records.
  - A refusal (P0002, 23514, 55000) is noted: "(kept TEST records refused (code): …)".
  - A missing function (PGRST202, 42883, 42501) is noted, not retried.
  - Any other error is a 503 retry. A retry calls it again, and 259 answers already.
  - The reply adds kept_test_records, the function's answer.
- **The delete page:** sfRunKind maps base_page delete_test_data to write.
  - A succeeded delete run must send write, as a data operation's ("a delete page's run that succeeded must report write…"); without it, no outcome would mark the sets deleted.
  - Its write goes through switchboard_record_run_outcome, its sample drop runs as a write's (none to drop), and its line is sfRunLine's.
  - A pretend run's line starts SIMULATION.
- **index.ts** wires recordKeptTestRecords by rpc.

**Tool (switchboard-runs.ts):** lowerIds lower-cases test_data_of.request_id, on the queue and on the correction. The queue tool's reads list switchboard_actions, which 259's queue reads.

**mcp (index.ts):**
- The queue tool's description names the page delete_test_data, keep_test_records, kept_test_records (run.result and the preview's request.kept_test_records), and the delete page's orgs, operation, counts.expected, test_data_of and steps.
- The correction tool says keep_test_records and test_data_of never change, and that a delete page takes only wording or allows.
- Four refusals are quoted word for word, and a test reads 259 to check each.

**Tests:**
- runner 191 (7 new);
- tool, mcp and tables 73;
- function suites 377;
- scripts 77;
- full app suite 3941 (7 skipped). Its first run had one failure that didn't come back on the rerun, in files this step didn't touch.
- No added line has an arrow followed by arithmetic.

**Cold review** (one round): no must-fix. Should-fixes taken:
- any rehearsal sandbox matches, as 259 has it;
- a missing verb in mcp's sentence;
- the retry test now follows through to the evidence and the status.

Noted, not changed: a malformed kept_test_records ends the run through final(), as 17.1 says, so those records go unrecorded. The helper must send the shape below.

**Not deployed.** The plan guard read the scope's deploy line "switchboard-runner and mcp" as one name, refused both deploys, and db:deploy was released. A follow-up step with `deploy: switchboard-runner, mcp` deploys them.

**For the desktop helper (the data runs thread), exactly:**
- **A pre-check with request.keep_test_records true:**
  - its rehearsal's keep_test step leaves the TEST records in the rehearsal sandbox;
  - on a pass, or on a FAIL at the rehearsal (ok true, pass false, failed_check "rehearsal", checks the production checks that passed), its /result body adds `kept_test_records: {count, sandbox}`, where count is the TEST records left (1 to 999,999,999) and sandbox is the rehearsal sandbox's alias exactly as in request.orgs;
  - it is never sent on ok false, on any other FAIL, or from a request without keep_test_records;
  - it keeps the record Ids on the PC (rehearsal-ids.csv).
  - The reply's kept_test_records is 259's answer {recorded, already, request_id, kept}, or null with a note in the summary if refused.
- **A delete_test_data page:** an sf_run like any other, its request in the payload's link.
  1. Confirm Organization.IsSandbox on orgs[0] before anything, and stop with nothing deleted if not.
  2. find_kept_test reads the Ids from the PC, and stops with nothing deleted if any isn't a TEST record. Records already gone are counted and reported.
  3. type_count asks for the number found.
  4. delete_kept_test deletes only those records.
  5. confirm_gone confirms none are left.
  6. Its /result is a data operation's: {ok, pass, write: {…counts…}}, and write is required when ok is true.
  
  ok true with pass true marks the pre-check's kept sets deleted (259). Pretend makes its data up as for any pretend run, with the reply's lines starting SIMULATION.

### 17.11 s37: O29 (selected_by kind file) and O27 (file_sha256) (2026-11-28)

The field names are the data runs thread's own. Built in runContract.js `requestProblems`, so the queue tool and the correct tool apply the rules before the database, and the page draws only requests that pass them.

- **O29, kind file.** `selected_by {kind: "file", text}` is accepted on insert, upsert and multi only (`FILE_SELECT_KINDS`).
  - It needs no details.queries "records" entry. A "sandbox records" query, or selected_by.sandbox_text, is refused: those belong to a filter.
  - It needs selected_by.text, operation.file (an insert already needed it) and operation.file_sha256.
  - On update, delete and undelete it is refused: "Fix selected_by.kind: a file of rows selects only for an insert, upsert or multi; an update picks records that exist, so use ids or filter."
  - "Add selected_by" says "kind ids, filter or file" where a file is allowed, and "kind ids or filter" elsewhere.
- **O27, file_sha256.** It must be 64 lower-case hex characters (`FILE_SHA256`), on the operation and on each multi step that has a file.
  - It is required on the operation when a file selects, and on every multi step with a file.
  - An Id-list insert may send it, and its shape is checked all the same.
  - Any other shape gets "Fix …file_sha256: 64 lower-case hex characters (0-9 and a-f), the file's SHA-256 (Get-FileHash's, lower-cased)."
  - A hash with no file gets "Leave …file_sha256 out, or add …file".
  - **Decision:** a hash is not required on an insert selected by ids. Requiring it would refuse today's insert and upsert simulations (simulation.js, outside this step).
- **The page.** `selectedByText` gives the file's text, then "The rows come from <file>, a file of rows on your PC, not from a query of records."
- **Descriptions.** queue_switchboard_run_request covers kind file and file_sha256. correct_switchboard_run_request says a file edit changes operation.file only for now (below).
- **What the database still lacks** (checked live: queue e9327477 and correct 8d964aea are 259's, and neither mentions file_sha256). This is for a later migration; no SQL was changed here.
  1. *Queue.* A data operation whose operation.file_sha256 differs from its pre-check's is already refused, but under "the operation's other details (external id, steps)". The later migration should compare file_sha256 beside file and name it "the file". **This does not block data runs queueing an insert:** kind file is accepted, since the queue doesn't check selected_by's kind, and a matching hash passes.
  2. *Correct, file edit.* 259 sets aside only operation.file, so a new file with a new hash is refused, naming operation.file_sha256. It should also set aside operation.file_sha256, plus each operation.steps[i].file and file_sha256. Until then a changed file of rows means a new pre-check. This doesn't block queueing; it blocks only correcting a file in place.
  3. *Correct, records edit.* On a file selection, a change of rows is a change of the file, so it should be a file edit (rehearsal), not records. The later migration should refuse kind records on a kind-file request, naming the file edit. A change from ids to file falls under records_filter today, which reruns the count, backup, sample and rehearsal.
- **Not changed:** the precheck's count step for a file selection is still count_listed ("Count how many of the N listed still exist"), as on today's insert simulation. Its own wording for a file is for a later step if wanted.
- Deployed at s37: switchboard-runner v26 (it imports runContract.js) and mcp v236. Each answers an unauthenticated POST with its own 401. These are the second deploys, made after the cold review's two wording fixes. The first deploys, v25 and v235, came before those fixes.

### 17.12 s37b: two fixes from the data runs thread (2026-11-28)

1. **A multi with files (O30, as closed at data runs' s13b).** A multi has no file on the operation, so under kind file it isn't asked for operation.file or operation.file_sha256.
   - Each entry of operation.steps that has a file needs its file_sha256: 64 lower-case hex, as O27.
   - A step may carry match_field and label_plural. Each is text if present; otherwise "Fix operation.steps[i].<key>: text, or leave it out."
   - Under kind file, a multi none of whose steps has a file is refused: "Add a file to operation.steps: a multi selected by a file of rows names, on each step, its file and file_sha256."
   - Under kind file, every step is an insert, for now: "Fix operation.steps[i].kind: a multi selected by a file of rows inserts only, for now; an update step needs its own request."
   - Any multi that carries operation.file or operation.file_sha256 is refused: "Leave operation.file and operation.file_sha256 out of a multi: each step names its own file and file_sha256." This was added after the cold review.
   - A nested multi step gets only the existing "each needs an object and an operation" message.
   - Otherwise a multi by ids or filter is unchanged.
   - An undo or correction page of a multi still isn't matched step by step, as before s37b.
   - On the page, `selectedByText` names each step's file: "The rows come from accounts.csv, contacts.csv and gifts.csv, files of rows on your PC, not from a query of records."
   - Data runs' three-step request (Account, Contact and Gift__c inserts with label_plural, file, file_sha256 and match_field) passes as a pre-check and as a data operation (tests).
2. **write_step matching** now runs only on a data operation page, or on any page whose steps list write_step. Before this, it ran on every page, so no multi pre-check could pass. A data operation is still matched step by step, and a data operation with no write_step at all is still refused.
- The queue_switchboard_run_request description says all of this, with the example step.
- **Database:** 17.11's three items stand. The queue doesn't check operation.steps' keys, and compares operation.steps whole under "other details", so a data operation's steps (files and hashes included) must equal its pre-check's. Item 2 there already names steps[i].file and file_sha256 for the correct function's file edit. Nothing here blocks queueing.
- Deployed at s37b: switchboard-runner v27 and mcp v237. Each answers an unauthenticated POST with its own 401.

### 17.13 s38: O25 (a delete's and an undelete's pre-check, result.reads) and O26 (undo.cannot_undo) (2026-11-28; deployed at s38b)

The names are the data runs thread's own, as agreed with the hub. The rules live in runContract.js, shared by the page, the queue and correct tools, and the runner.

- **O25, step codes.** All are in the Production pre-check group, on production.
  - A delete's pre-check lists `count_children`, `check_blanked_links`, `check_blocking_links` and `login_can_delete` (DELETE_PRECHECK_STEPS). It checks login_can_delete in place of login_can_change.
  - An undelete's lists `check_in_bin`, `check_parents_exist` and `check_unique_unused` (UNDELETE_PRECHECK_STEPS), and keeps login_can_change, in a restore's words.
  - Refused:
    - a pre-check missing its codes ("Add the delete's pre-check steps: …");
    - a code on any other operation ("Fix steps[i]: count_children is for a delete's pre-check only.");
    - login_can_change on a delete ("…checks login_can_delete, not login_can_change.");
    - any of them off the pre-check, by its group.
  - A correction reruns them with the count check, or the login check for login_can_delete.
  - "Run the pre-check and rehearsal again" lists the operation's own codes.
  - **Wording**, each in plain words:
    - "Count the child records that would be deleted with the N records."
    - "Count the links on other records that the delete would leave blank."
    - "Count the links on other records that would stop the delete."
    - "Check the login doing the delete may delete Gift records."
    - "Confirm the N records are still in the recycle bin, and read the days left before Salesforce empties it."
    - "Confirm the parent record each one points at still exists, so it can come back."
    - "Confirm no live record now holds a unique value one of them had, which would stop the restore."
  - **No update wording on a delete or undelete page.**
    - login_can_change reads "…doing the restore may restore Gift records from the recycle bin" on an undelete. On a delete, which never lists it, it would read as a delete.
    - rehearse_operation reads "Run the same delete (restore) and confirm each one is in the recycle bin (is back)".
    - An undelete's create_test adds "and delete them to the recycle bin", and its rehearse_undo reads "…back in the recycle bin".
    - Tests check that no delete or undelete pre-check, data operation or undelete page has "may change", "doing the update" or "changed".
- **O25, result.reads** (`readsProblem`, `readsView`).
  - The shape is set by the request's operation:
    - a delete gives exactly `{knock_on_counts: {children, links_blanked, links_blocking}, undo_until}`. Each count is a whole number, 0 or more, and undo_until is an ISO date and time with its zone (`YYYY-MM-DDTHH:MM[:SS[.s]]` with Z or ±HH:MM, which must parse);
    - an undelete gives exactly `{days_left}`, a whole number from 0 to 15.
  - **Refused** by the runner before anything is stored, with a 400 and the run failed:
    - reads on any other operation;
    - a missing or extra key;
    - any other shape;
    - reads with ok not true;
    - reads from a write's or a check's run.
  - Kept on any run with ok true (a pass or a FAIL), and only when the run has its link's request to check the shape against.
  - undo_until must name a real day: 2026-02-30 is refused, although Date.parse would roll it over.
  - The runner keeps reads on the run row's result, beside the checks, and get_switchboard_run shows it in run.result.
  - On the pre-check (or correction) page the status line adds "The pre-check read:".
    - A delete shows "11 child records would be deleted with them.", "3 links on other records would be left blank." and "0 links on other records would stop the delete."
    - It then shows "The recycle bin keeps them until <local time>, so the undo must run before then."
    - An undelete shows "9 days left before Salesforce empties the recycle bin."
    - Malformed reads draw nothing.
- **O26, undo.cannot_undo.** A list of sentences in diagnosis's words.
  - It goes on a pre-check, a data operation or a correction. Anywhere else it is refused ("Leave undo.cannot_undo out…").
  - A delete on those pages needs at least one sentence ("Add undo.cannot_undo: …; a delete always has some.").
  - Any other shape gets "Fix undo.cannot_undo: …".
  - The page shows it as its own block, "The undo can't put back:" with one bullet per sentence, after the undo line and before Approve. A closed undo has none.
- **Pretend mode** (simulation.js) has four new scenarios:
  - `precheck-delete` and `precheck-undelete`, waiting;
  - `pretend-precheck-delete` and `pretend-precheck-undelete`, finished with a PASS and their reads (pretend scenarios delete_precheck_ok and undelete_precheck_ok).
  - `dataop-delete` now carries cannot_undo.
  - Each pretend pre-check carries its data operation's operation and counts, so 259's queue would accept it as that data operation's pre-check (simulation.test.js checks this the way 259 compares).
  - The RunPage test prints the two pretend pages' text.
- **Descriptions:** queue_switchboard_run_request names the seven codes, the reads shape and cannot_undo.
- **What the database still lacks.** Checked live: queue e9327477, correct 8d964aea, preview 97ee0731 and record_run_evidence 5548ba77 are 259's. None mentions the new codes, reads or cannot_undo. No SQL was changed. A later migration must:
  0. *Queue: the data operation against its pre-check (found in cold review).* 259 compares the operation (minus kind, object, field, value and file) and the counts (minus total, expected, skipped and undo_up_to) whole.
     - An undelete data operation must carry operation.days_left. A delete may carry counts.children, links_blanked and links_blocking. In both cases the pre-check must carry the same values, or naming it is refused ("the operation's other details", "the count").
     - These are what the pre-check reads, and days_left drops each day. The later migration should leave operation.days_left and the three knock-on counts out of that comparison, or take them from the pre-check run's reads.
     - **Until then this does block walking an undelete** unless diagnosis puts the same operation.days_left on both requests: the pre-check's estimate, carried unchanged to the data operation. The pretend pair does this (days_left 9 on both).
     - A delete is not blocked: the knock-on counts are optional, or the same counts go on both, as the pretend pair does.
     - A pre-check that carries the counts shows them twice: in its Knock-on row and in "The pre-check read:". The numbers can differ, since the first are diagnosis's and the second the run's.
  1. *Preview.* `switchboard_run_preview`'s run adds `reads` when `result.reads` is an object, as it does for kept_test_records. Until then a real (or real pretend) page draws no "The pre-check read:" block. The reads are still on the run row, and get_switchboard_run shows them. **This does not block walking a delete or undelete;** only the page's reads block waits.
  2. *Correct.* `undo.cannot_undo` changes today only with a field, records or records_filter edit, all of which take out the whole of `undo`. A wording edit that changes only those sentences is refused, naming undo.cannot_undo. The later migration should let a wording edit change undo.cannot_undo, since the sentences are wording and rerun nothing. Not blocking: queue a corrected request instead.
  3. *Queue (optional backstop).* Refuse a delete's pre-check or data operation without undo.cannot_undo, and the seven codes on the wrong operation, as the page's rules already do. Not blocking.
  - No change is needed for the step codes themselves. The queue checks only keep_test and delete_test, and the correct function checks no step codes. Evidence check names (count, login, …) are unchanged. On the page, a correction reruns the new codes with the count and login checks, so the helper should report them under count and login. **Data runs to confirm.**
- **Deploy:** held at s38 (the hub held tool changes while two client fixes were mid-run, and the runner also serves the v2 runs). Done at s38b, 2026-11-28, after Alex confirmed at 08:52 that no client work was running: mcp v238 and switchboard-runner v28, from a worktree level with main. Unauthenticated POSTs got each one's own 401 (mcp "Unauthorized"; the runner's /queue `{"ok":false,"error":"unauthorized"}`), with no boot error.
- **Migration 260 (next):** items 0, 1 and 2 above, in switchboard_queue_run_request, switchboard_run_preview and switchboard_correct_run_request. Item 3 stays optional.

### 17.14 s38c and s38d: three answers for data runs, and migration 260 (2026-11-28; 260 queued at s38d, not applied)

**Answers (read only, from the code and live rows):**
1. **Reads on a correction's run: accepted, which is right.** A correction's Approve on a data operation or undo is the link's rerun (259's consume: `v_as_rerun` when page is correction and base_page dataop or undo), and on a pre-check it is the approval of a precheck base page. Either way the runner's sfRunKind gives "pre-check", so reads are checked against the request's operation and kept. 17.13 says the page shows reads "on the pre-check (or correction) page", and readsView draws them there. No fix.
2. **The five check-less codes stay without a check name of their own.**
   - Evidence names are per check (count, login, automation, backup, sample, rehearsal; 251), not per step, and the helper refuses a name twice.
   - So count_children, check_blanked_links, check_blocking_links, check_parents_exist and check_unique_unused belong to the one count check. That check reports count once, after count_listed (or check_in_bin) and those steps have all passed.
   - login_can_delete is login.
   - This is what runContract's KIND_STEP_CHECKS already says for corrections (each reruns with count, or login), and what the page shows: the numbers in reads ("The pre-check read:"), the pass in the one count check.
3. **w17's write was stored as the outcome, by design, and the kept set was marked.**
   - The runner keeps a write's write object as the request's outcome (switchboard_record_run_outcome, 254), never on the run row, whose result is pruned after 30 days.
   - Request 9dd4f15c has outcome {changed: 3, rows: [{label, before 3, after 0, goal 0}]} from run 085967ae.
   - Pre-check 48a73212's one kept set (run f82aa7b4, count 3) has deleted_by 9dd4f15c. Nothing is wrong.
   - **claude_reader:** it is granted columns one by one (platform.apply_reader_access, 192). The three columns 254 and 259 added (outcome, kept_test_records, test_run_ids, and outcome_run_id and outcome_recorded_at with them) came after the table was registered, so get_sql_read is refused. get_records already returns them, and they hold counts, labels and run ids, not field values.
   - Recommended: give claude_reader those columns by calling `platform.apply_reader_access('public.switchboard_run_requests'::regclass)` in a migration of its own (as 239 does), with conformance. It is not in the three functions, so it is not in 260.

**260 (built in the scratchpad, not yet written to the repo):**
- From 259's bodies, whose md5s were checked against live (prosrc: queue e9327477, correct 8d964aea, preview 97ee0731). No migration past 259.
- Item 0: the counts comparison also leaves out children, links_blanked and links_blocking, and the operation's other details also leave out days_left.
- Item 1: the preview's run adds reads when result.reads is an object.
- Item 2: a wording edit takes undo.cannot_undo out of both sides of its diff (an undo left empty counts as left out). It then refuses a changed cannot_undo off a pre-check, data operation or correction page, one taken out of a delete, and anything but one or more non-blank text sentences.
- A smoke check covers each item. The runner's splitter gives 14 statements; every RAISE's placeholders match; no IF condition is cut short; every arrow followed by an operator is bracketed.
- Test 11 drafted.
- **Stopped at the plan guard:** this step's SQL line names no tables, so writing test 11 (and 260) is refused, because both change switchboard_run_requests, switchboard_actions and switchboard_runs (260 also switchboard_run_samples, switchboard_run_links and switchboard_code_reviews).

**s38d: 260 written and queued.**
- **Drift check:** no drift (queue e9327477, correct 8d964aea, preview 97ee0731). The db:fn items were claimed again.
- **Section 4 added: claude_reader.**
  - `platform.apply_reader_access('public.switchboard_run_requests'::regclass)` regrants the columns in the read settings, from nothing.
  - A check then requires kept_test_records, test_run_ids and outcome to be readable, every listed column to be readable, and every column the read settings leave out to stay unreadable.
  - No column of the table is secret today, so that last check guards only later changes.
- **Cold review** (one round, a separate agent): no must-fix. It traced every smoke check and test 11 check as passing and none as vacuous.
  - Taken: a wording edit takes undo out of the comparison only when undo held cannot_undo, so a stored `undo: {}` still differs from no undo, as in 259.
  - Not taken here: runContract accepts `undo.cannot_undo: []` on a non-delete, which the database refuses. That is runContract's to tighten, at s39.
- **Checks:**
  - The runner's splitter gives **16 statements**.
  - 108 RAISEs match their arguments.
  - 152 IF conditions, none cut short.
  - Every arrow followed by an operator is bracketed in both files; test 11's four were bracketed at s38d.
  - The repo files equal the reviewed drafts byte for byte.
- **Queued** as action 52142b81-7737-4ab2-97f4-09b27470bcc1, for its dry run. **Not applied.**
- Test 11 (36 checks) is queued with --test only once 260 is applied.

**s38e:**
- 260 is applied: run 79008337-c233-43b7-9fab-cc097f4e77c8, 16 statements, CONFORMANT, reader section "covered".
- The live prosrc md5s equal 260's bodies: queue c81e209e, correct 68ae1d04, preview 72ae369f.
- Test 11 is queued with --test as action 7874a446-88d3-4cd4-852a-e03e1a4cedf7. Its result is not in yet.

**s38f: test 11's one failure was the test's expected text, not 260.**
- **Result:** run 56366e41 passed 35 of 36. The one failure is wording_delete_null_refused, a wording edit of a delete pre-check with undo {"cannot_undo": null}.
- **What live 260 does with it: refuses it, with a different message.**
  - jsonb_strip_nulls leaves the new side's undo as {}. That holds no cannot_undo, so it stays.
  - The stored undo held only cannot_undo, so it is taken out whole.
  - The diff then names undo before the take-out rule is reached. The message is: "switchboard_correct_run_request: a wording edit changes only the headline, side effects, problem wording or what diagnosis allows (it changed undo); name the edit kind that reruns what changed."
  - The same run's refusals_left_cannot_undo check passed, so the delete's sentences stayed stored.
- **Why the refusal is right:** a delete's cannot_undo can't be removed this way. So there is no gap, and 261 is not needed. Nothing was numbered or claimed for it.
  - The cold review's trace and mine both predicted the take-out message. Both missed that s38d's own fix (taking undo out only when it held cannot_undo) keeps the new side's {} in the comparison.
- **Fix, in test 11 only:** the expected text is now that message.
- **Requeued** with --test as action e0c89933-ddaf-4ba3-9867-da06cc0b2730.
- **Left as it is:** on an update's pre-check, undo {"cannot_undo": null} over a stored cannot_undo is refused the same way, although leaving undo out passes. Null is not quite "left out" there. That matches how 259 compared an emptied nested object, and blocks nothing: diagnosis leaves the key out.

### 17.15 s39: the undo page by the kind it undoes, O28, the rest of O30, O6 and O7 (2026-11-28)

All of it is in runContract.js, shared by the page, both tools and the runner.

**1. The undo page, worded by the kind of run it undoes** (data runs' w24, which their insert and upsert undo walks wait on). whatChanges, then the Write step:

| Kind undone | What changes | Write step |
|---|---|---|
| update | Puts back up to N records of <object> from the backup of run X. (as before) | Put back up to N records from the backup. |
| insert | Deletes up to N records of <object> that run X created, by the Ids it saved. | Delete up to N records that the run created, by the Ids saved on your PC. |
| upsert | Puts back up to U updated <object> records from the backup of run X, and deletes up to C it created. | Put back up to U updated records from the backup, and delete up to C the run created. |
| delete | Restores up to N records of <object> from the recycle bin, undoing run X. (as before) | Restore up to N records from the recycle bin. |
| undelete | Deletes again, to the recycle bin, up to N records of <object> that run X restored. | Delete again, to the recycle bin, up to N records the run restored. |

- **upsert:** U is counts.update and C is counts.create.
  - Either one missing: "Add counts.update and counts.create on an upsert's undo: the records the run updated, which the undo puts back from the backup, and those it created, which it deletes. Without both the page can't say what it undoes."
  - Each is an upper bound beside undo_up_to, so after a stopped run they may add up to more. The cold review dropped a "must add up" rule that would have refused a stopped upsert's undo.
- **multi:** no undo page. Refused with "Fix page: a run across several objects has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued."
- The login step already followed the kind (UNDO_KINDS).
- An undelete's undo page no longer shows the "Recycle bin: N days left" row: those days were read before the restore.

**2. O28.**
- An insert (pre-check, data operation, correction) needs operation.match_field: "Add operation.match_field: the field each row is matched by; an insert needs one."
- So does each multi insert step with a file: "Add operation.steps[i].match_field: the field each row of <file> is matched by; an insert needs one."
- A multi step with no file (selected by ids) needs none.

**3. What remained of O30 as closed at data runs' s13b, listed before building:**
- (a) Every multi step is an insert, whatever selects it. s37b refused other kinds only under kind file. Message: "Fix operation.steps[i].kind: across several objects each step is an insert, for now; …".
- (b) match_field on each multi insert step with a file (O28, above).
- (c) Found in s13b, though under O25: an undelete's pre-check refuses count_listed and count_filter, since check_in_bin is its count. Message: "Fix steps[i]: an undelete's pre-check counts with check_in_bin, not count_listed: the records are in the recycle bin." "Run the pre-check and rehearsal again" lists neither for an undelete, and the simulation's undelete pre-check lost count_listed.

**4. O6, reference columns.**
- In data runs' helper, a reference column is a column of the step's file: `<Field>@<step>` (chain.mjs LINK, `/^([A-Za-z][A-Za-z0-9_]*)@([1-9][0-9]?)$/`), filled from the Id map.
- The request can now name them as operation.steps[i].refs, a list such as ["AccountId@1", "Contact__c@2"]. Each must name an earlier step by its 1-based number, one step per field.
- Refused:
  - "Fix operation.steps[i].refs[j]: "<Field>@<step>" with an earlier step's number, 1 to i; step i+1 can't link to itself or a later step.";
  - a field named twice;
  - refs that isn't a list;
  - refs on the first step.
- The write step says "Fills AccountId from step 1 (Accounts) and Contact__c from step 2 (Contacts), by the Id map on your PC."
- **refs is optional.** Data runs' requests carry the columns only in their files, so the page can check and show them only when the request lists them. Data runs to send refs from each file's header. The helper's own file check stays the gate.

**5. O7, pause_before.**
- On a step it is true or left out, on the operation step and its write_step together. Otherwise: "Fix steps: a write_step has pause_before exactly when its operation.steps entry does."
- The write step reads "Pause before this: you type its count, N, before it runs." It used to read "Pause before this."

**6. undo.cannot_undo: [] is refused on any operation**, as 260's correct refuses it: "Fix undo.cannot_undo: one or more sentences …, or leave it out."

**7. Pretend scenarios:** pretend-undo-insert, pretend-undo-upsert, pretend-undo-undelete, and pretend-dataop-multi-refs (three file steps with match_field, refs on steps 2 and 3, and pause_before on step 3). dataop-insert gained match_field. undoPage words each kind's headline and sample.

**Database.** Checked against 260, live. Nothing here blocks a walk.
- The queue compares a data operation's operation.steps with its pre-check's whole, under "other details", so refs, pause_before and match_field must match there; a pre-check and its data operation carry the same steps.
- The queue doesn't refuse a multi undo page. The tool refuses it first, from requestProblems. A later migration could add that refusal to the queue as a backstop. Optional.
- No other queue or correct rule needs match_field, refs or pause_before.

**Not deployed at s39** (see the report): two fixtures in supabase/functions/_shared/tools/switchboard-runs.test.mjs predate the new rules, and that file is outside s39's scope:
- the s37 insert by file has no match_field;
- the upsert undo correction has no counts.update or counts.create.

The tool code is unchanged. The follow-up updates those two fixtures, then deploys.

**s39b: deployed.**
- Fixtures updated: BY_FILE's insert gained match_field Import_Ref__c, and the upsert undo correction gained counts.update 30 and create 15. Nothing else changed.
- Tests:
  - the queue tool's tests pass, 20 of 20;
  - the full app suite: 4024 passed, 7 skipped;
  - runner 192, mcp 55, tables 1, scripts 77.
- Deployed from a worktree level with main: **mcp v239 and switchboard-runner v29**, holding db:deploy for the two deploys only, then released.
- Unauthenticated POSTs got each one's own 401, with no boot error: mcp "Unauthorized"; the runner's /queue `{"ok":false,"error":"unauthorized"}`.

### 17.16 s40: data runs' slice 4, the logic kind (O31 to O40), and the remove_temp_class page (2026-11-28)

A logic run re-runs logic by a temporary Apex batch class. The page, contract, tool and runner side are here. The database side is s41's migration 261 (below). The names are the agreed ones.

**Contract (runContract.js).**
- OPERATIONS gains `logic`; PAGES gains `remove_temp_class` (REMOVE_CLASS_PAGE, REMOVE_CLASS_STEPS: the only places the name lives, so data runs can rename it).
- **O31.** operation {kind logic, object, object_label, fields, class {name, test_class, files, commit, input}}. No field, value, file, file_sha256, external_id, steps or match_field. Selected by a filter only: "Fix selected_by.kind: a logic run selects by a filter only, never by ids; …". What changes: "Sets <fields> on up to N records of <object> by the reviewed class <name>."
- **O32.** code_review {review_id, commit}: required on the data operation, optional on a pre-check or correction, refused on any other run. A different commit than class.commit: "Fix code_review.commit: it is X, but operation.class.commit is Y; the run deploys only the reviewed commit."
- **O33.** LOGIC_PRECHECK_STEPS and logicDataopSteps(input) in the agreed order, checked whole (keep_test in place of delete_test when the request keeps its TEST records). rehearse_undo, count_listed, write_step and skip_edited are refused on a logic run; the logic-only codes are refused on any other run. The four agreed texts word for word; the others in plain words (17.16 page text in the s40 report).
- **O34.** predicted: required on a logic pre-check and data operation, and on a correction listing check_predicted. Each TEST record's before and after name only operation.fields; counts each a whole number. Shown as a "Predicted" block on the page listing check_predicted or read_back.
- **O35, O40.** temp_code required on a logic pre-check, data operation, correction and removal page. reason needed when from is request. removal_test an Apex name, never the class or its test_class. The problem box's "Temporary class" row: "removed after the run" or "kept after the run (<reason>)", the client's setting when there is no reason.
- **O36.** outcomeView adds job, input and class_kept. The status line of a used logic data operation: "temporary class <name> kept: <why>; it still needs removing, as its own run, validated first with <removal test>, then quick-deployed."
- **O37.** undo.level backup_only and at least one cannot_undo sentence; no undo page ("Fix page: a logic run has no undo page. …"). A code correction runs again confirm_sandbox_code and run_sandbox_tests (they ran on the old commit), the six rehearsal steps and the code review; value, file and records edits are refused.
- **O38.** class.input ids up to 50,000 (LOGIC_IDS_MAX), else search, checked against counts.expected. The "Class input" row says which, and on search that a record changed since the pre-check stops the run.
- **O39.** writeChecks(r): a logic data operation's phase passes only with tests and code_review in use too.
- **Removal page.** One production org, role target. operation is the logic run's (kind logic). class_of {request_id, run_tag, name}, name the class's. temp_code with its removal_test. Steps validate_removal, quick_deploy_removal. No selected_by, counts, undo, sample, predicted or code_review. Its own count sentence, banner, Approve label, undo line and "After you approve". A page naming any other org isn't drawn.

**Runner (core.ts).**
- The tests check: {check: tests, org: sandbox, count (1 or more), commit?}, only from a logic run's pre-check; count on any other check is refused. It goes on the run row with the others.
- A logic data operation's write may carry job {batches_done, batches, errors} and input (the request's class.input); any other run's may not.
- class_kept {name, why} comes beside write (never inside it), on a logic data operation only, named for the request's class, and only on a stop or failure. The runner records it on the outcome with the write: {...write, class_kept}.
- sfRunKind: remove_temp_class is a write, and one that succeeded must report write.

**Pretend scenarios:** pretend-precheck-logic, pretend-dataop-logic-ids, pretend-dataop-logic-search (62,000 records), pretend-logic-stopped (class_kept), pretend-remove-temp-class.

**What 261 must do (s41), against 260 as live** (updated at s40b for remove_temp_code, removal_of, delete_id_file and id_file). Tables: switchboard_run_requests, switchboard_run_links, switchboard_runs, switchboard_actions, switchboard_code_reviews. Functions: switchboard_queue_run_request, switchboard_correct_run_request, switchboard_record_run_evidence, switchboard_consume_run_link, switchboard_record_run_outcome, switchboard_run_preview.
1. **queue:** take page remove_temp_code, and operation.kind logic and remove_class (remove_class on the removal page only).
   - A logic request selects by filter only.
   - Its code_review.review_id names the caller's switchboard_code_reviews row, status reviewed, at operation.class.commit, in the same project.
   - A logic data operation copies the pre-check's tests evidence, as the other checks, and compares operation (fields and class whole), predicted and temp_code with its pre-check under "other details".
   - At queue it writes the code_review evidence {check: code_review, passed_at: the review's reviewed time, commit}.
2. **queue, the removal page (remove_temp_code):**
   - removal_of.request_id names the caller's logic data operation (base_page dataop), same project and target org, agreeing on simulation and pretend; removal_of.run_tag is that run's tag.
   - The database takes the class (name, test_class, files), its commit and temp_code.removal_test from that request, and refuses a page whose operation.class or removal_test differ.
   - What is left comes from that run's recorded outcome: class_kept (the class and its test class) and id_file "left". The page's steps must match: the whole removal (with delete_id_file only when the file was left), or the Id file only (find_kept_class, type_count, delete_id_file, confirm_gone, save_results, no temp_code).
   - Refuse it when that run left nothing (no class_kept and id_file not "left"), when an earlier removal page for it removed everything, or while another removal page for it is running. As test_data_of does.
3. **queue:** refuse undo_of.request_id naming a logic data operation ("a logic run has no undo page").
4. **record_run_evidence:** take check tests (org sandbox, count, commit?) from a logic pre-check's run, and keep count on the evidence (O39).
5. **consume:** a logic data operation needs, in use, the five write checks plus tests and code_review, each commit-bearing one at operation.class.commit. Its request.code rule is superseded by code_review for a logic run. A removal page needs no evidence; its total_count is null (type_count counts what find_kept_class finds).
6. **correct:** a code edit on a logic request voids the tests, rehearsal and code_review evidence and needs a code_review at the new class.commit. Refuse value, file, records and field edits on a logic request (a field edit is a code correction). A removal page takes wording and allows edits only, as a delete page.
7. **record_run_outcome:** take base_page remove_temp_code. A logic data operation's outcome stays shape-free, with class_kept and id_file kept as sent; a removal page's keeps remove {removed, test_count, id_file}. A later removal page is refused once an outcome shows nothing left.
8. **preview:** nothing new beyond the request (removal_of, temp_code, predicted, code_review are in the request JSON); confirm the removal page's outcome returns on its own link.
9. **claude_reader:** no new columns expected; run apply_reader_access only if 261 adds one.

Numbering first: `claims.cmd number-migration` before writing, then a test 12 under supabase/tests/sb3_pages-h6v/.

**Cold review (one round, a separate agent), fixed:**
- a logic correction never lists count_listed;
- counts.total must equal counts.expected;
- temp_code.reason is at most 200 characters;
- code is left out of a removal page;
- the page's kept-class line needs the request's class name;
- the runner's tests check comes only from a pre-check's run, and a logic pre-check that passed must report it.

**Left open:**
- a code correction also reruns the sandbox tests (beyond O37's words, for data runs to agree);
- the removal page's link to its kept class is the database's (261 item 2);
- a field edit on a logic run doesn't rerun the code review;
- the prediction is one block after "This run will:", not beside each step.

**Deployed (s40):** mcp v240 and switchboard-runner v30, from a worktree level with main, holding db:deploy for the two deploys only. Each answered its own 401.

### 17.17 s40b: the removal page to data runs' shape, the Id file, the prediction beside its step, the field edit (2026-11-29)

**1. remove_temp_code** replaces remove_temp_class, and removal_of replaces class_of.
- One production org, role target.
- operation {kind remove_class, object, object_label, class {name, test_class, files, commit}}. remove_class is refused on any other page, and logic is refused on this one.
- removal_of {request_id (lower-case uuid), run_tag}. temp_code {removal_test} only, never the class or its test_class.
- Steps, one of three lists (REMOVE_CLASS_STEPS and REMOVE_FILE_ONLY_STEPS):
  - the whole removal: find_kept_class, validate_removal, type_count, remove_class, delete_id_file, confirm_gone, save_results;
  - the same without delete_id_file, for a search-input run, which has no Id file;
  - only the Id file left: find_kept_class, type_count, delete_id_file, confirm_gone, save_results, with no temp_code.
- The page's step words are its own (PAGE_STEPS): find_kept_class, validate_removal and remove_class in data runs' words; type_count counts what find_kept_class finds; confirm_gone names the class and the file separately.
- What changes, Selected by, After you approve and the find_kept_class line all follow what is left.

**2. delete_id_file.**
- It comes directly after remove_class on a logic data operation, on ids input only: "Delete the Id file dataop-ids:<Class>:<run key> from production."
- The run key is the run tag: the request's own on a data operation, removal_of.run_tag on the removal page.
- The data operation's remove_class now reads "Remove the class and its test class, validated first with <removal test>, unless the setting keeps the class." The Id file is no longer in it.
- **Outcomes.**
  - A logic write's id_file: deleted or left on ids input, none on search. The runner refuses any other value, and write.id_file on any other run.
  - A removal page's write.remove {removed, test_count, id_file}. The runner requires it when the run succeeded and refuses it elsewhere.
- **The status line.**
  - "the Id file dataop-ids:<Class>:<run key> was left in production; it still needs deleting, by its own run." It sits beside the kept-class line, which now reads "…; it still needs removing, by its own run (validated with <removal test>, then quick-deployed)."
  - A PASS that left the file reads "finished: PASS, Id file left".

**3. The prediction sits on its step:** inside check_predicted on a pre-check or correction, inside read_back on a data operation.

**4. A field edit on a logic run is refused:** "Fix changed.edit_kind: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit_kind code), with a new code review." code_review.review_id was already a lower-case uuid; a test now pins it.

**Pretend scenarios:**
- pretend-remove-temp-code, the renamed whole removal;
- pretend-remove-temp-code-file-only;
- pretend-logic-id-file-left, a PASS that left its file.
- pretend-logic-stopped now also left its file, so both status lines show.

**Cold review (one round, a separate agent).** No crash, and no wrong refusal for a non-logic request. Fixed:
- An ids-input logic run that succeeded must report write.id_file.
- write.remove follows the page's steps: no delete_id_file means id_file none; delete_id_file means deleted or left; with only the file left, removed names only the file.
- The Id file's run key is the logic run's tag on both pages. The simulation's removal_of.run_tag is now the data operation's run tag.
- The class-only find_kept_class reads "The class and its test class are…".
- The rerun list doesn't draw the prediction twice.
- The removal page needs operation.object_label.

Kept as departures: the third step list (no delete_id_file, for a search run), and the phase word "finished: PASS, Id file left".

**Deployed (s40b):** mcp v241 and switchboard-runner v31, holding db:deploy for the two deploys only. Each answered its own 401.

### 17.18 s41: migration 261, the logic kind's and remove_temp_code's database side (2026-11-29; queued, not applied)

**Drift check.** The seven live bodies' md5s match their migrations:

| Function | md5 | Migration |
|---|---|---|
| queue | c81e209e | 260 |
| correct | 68ae1d04 | 260 |
| preview | 72ae369f | 260 |
| record_run_evidence | 5548ba77 | 258 |
| consume | 6817a1b0 | 259 |
| retry | 3e73b331 | 259 |
| record_run_outcome | 5a4197b7 | 259 |

261 is built from those bodies: the build script applies each edit exactly once, or fails.

**What 261 does** (17.16's items):
- **Table.** switchboard_run_requests' page and base_page checks take remove_temp_code.
- **Item 1, queue.**
  - A logic pre-check and data operation are refused for:
    - a selection other than a filter;
    - operation.fields that aren't one or more API names, each once;
    - an update's keys on the operation;
    - an operation.class that isn't {name, test_class (not the class), files (repo paths, no "..", none absolute), commit, input};
    - a second count, or input that doesn't follow the count (ids up to 50,000, else search);
    - a temp_code that isn't whole: reason needed from a request and at most 200 characters, removal_test never the class or its test class;
    - no predicted;
    - an undo that isn't backup_only with cannot_undo;
    - steps other than the agreed ones, in order;
    - code on the request.
  - A check page for a logic run is accepted. Its other pages (undo, delete) are refused.
  - code_review is required on a data operation: the caller's review, reviewed, of class.commit, in the same project.
  - The data operation keeps it as evidence {check: code_review, org: production, passed_at: now, commit, review_id}. It also needs the pre-check's tests in use, and compares predicted and temp_code with its pre-check.
  - code_review, predicted and temp_code are refused on any other run. undo_of naming a logic run is refused. remove_class goes on the removal page only.
- **Item 2, the removal page.**
  - Its shape is the page's: one production org, no record parts, operation.object_label required.
  - removal_of names the caller's logic data operation: same project, run tag, target org, simulation and pretend.
  - Its object and class (less input) and its removal test must be that run's.
  - What is left comes from that run's outcome, less what earlier removal pages' outcomes removed:
    - the class, when the outcome has class_kept or the setting keeps the class (delete_after false);
    - the Id file, when the outcome's id_file is "left".
  - The steps must be the list for that: whole, class only, or file only (no temp_code).
  - It is refused:
    - with no recorded outcome;
    - when nothing is left;
    - while another removal page for that run is running.
- **Item 3.** No undo page for a logic run.
- **Item 4, evidence.**
  - tests is {check: tests, org: sandbox, count 1 to 999,999,999, commit?}. It comes from a logic run only, and its count is kept.
  - Every check on a logic run is at the class's commit.
  - A logic data operation's correction returns once tests and code_review are in use too.
- **Item 5, consume.**
  - A logic write needs tests and code_review in use, every commit-bearing check at class.commit, and its review still reviewed.
  - A removal page re-checks what is left, and that no other removal page for that run is running. **Retry** re-checks what is left too.
- **Item 6, correct.**
  - A logic run refuses value, file, records and field edits.
  - Its code edit:
    - reruns rehearsal, code_review and tests;
    - takes the class's commit and files, code_review and predicted out of the comparison;
    - needs a reviewed code_review of the new commit, in the same project;
    - brings that review in as evidence on a data operation;
    - supersedes the request's reviews of other commits, and its old named review.
  - A removal page takes wording and allows only, and is refused once its write ran.
- **Item 7, outcome.**
  - A logic data operation's outcome is checked: job {batches_done ≤ batches, errors}, input (the class's), id_file (deleted or left on ids, none on search) and class_kept {name: the class's, why ≤ 200}.
  - job, class_kept and id_file are refused on any other write.
  - A removal page's outcome needs remove {removed (≤ 50 names), test_count, id_file}, its id_file following its steps; a file-only page removes only dataop-ids:… names.
  - Both outcomes get still_left {class, id_file}.
- **Item 8, preview:** unchanged.
- **Item 9, reader:** no new column.

**Built-in smoke check (section 8):** about 50 calls past every changed line, undone by a sentinel. **Test 12:** about 125 checks over items 0 to 10, queued only after 261 is applied.

**Decisions.**
- **The code_review evidence's passed_at is the queue's now()**, the moment the database checked the review. The review's own time would start the 24 hours early, often already expired.
- **A code correction needs its new review already reviewed.** Nothing else can bring code_review evidence back into use: the review page's function isn't 261's.

**s41b (2026-11-29):**
- 261_logic_runs.sql and test 12 were written from s41's reviewed build, byte for byte (cmp), with no change beyond the build. The pending file is deleted.
- The checks were rerun on both files:
  - the runner's splitter: 25 statements and 2, with no reasons;
  - RAISE: 282 and 1, none mismatched;
  - IF: 364 and 14, none cut short;
  - the arrow check finds only the two `->'…' ? 'request_id'` lines from the live bodies, which are fine because `->` and `?` share a precedence and group left.
- 261 is queued for its dry run as action e6714f56-b004-4824-a54b-691db286f4f1. Queued, not applied.
- Test 12 is queued with --test only once 261 is applied and Alex asks for it.

**s41c (2026-11-30):**
- 261 is applied as run 50f1ad4c-69d5-490a-9d42-8218c935f670: 25 statements, CONFORMANT.
- The seven live functions' md5s equal 261's bodies; preview is unchanged at 72ae369f….
- Test 12 is queued with --test as action e26d7567-82e8-4196-8a76-49cace7dbc72. Its result is not in yet.

**s41e (2026-11-30):**
- Test 12's run 16ba52b7-62a1-444e-9887-c5ca421e0d2f failed one check of 160: outcome_job_fraction_refused.
- **The outcome function's message for a fractional job is Postgres's**, not 261's own.
  - switchboard_record_run_outcome refuses job {batches_done: 1.5} with `invalid input syntax for type bigint: "1.5"` (22P02), not "job is exactly …" (22023).
  - The cause: AND doesn't short-circuit, so the `::bigint` comparison is cast beside the whole-number regex.
  - Nothing is recorded: the shape check comes before any write in the function. The live function is unchanged (md5 66bb54fc…).
  - **For a later migration to tidy:** guard the cast with a CASE, so 261's own message and 22023 come back.
- **The runner (v31) does not stop a fractional write.job before the outcome function.**
  - logicWriteProblem refuses the report and fails the run.
  - But `final()` still sends body.write to switchboard_record_run_outcome, because the write may have run. 22P02 isn't among OUTCOME_FINAL_SQLSTATES, so the call is noted as "outcome not recorded (22P02)" and not retried.
  - Safe, but untidy: named for s41d.
- **The test change:** test 12's check now accepts either message, with a comment saying why. Requeued with --test as action e434abfa-ceb2-4d04-8b4b-288db4709370.

### 17.19 s41d: the page and runner follow-ups to 261 (2026-11-30)

Test 12 passed 160 of 160 (run f8b17d57-f6e1-4d4d-9c6f-acbd1238e339). No SQL in this step.

**1. Data runs' four points.**
- **a. id_file "none" on ids input.** The runner takes it only when the run stopped before upload_ids: ok true, pass false and no write.job, for example a wrong typed count. It is never taken on a failed run (ok false), which may have died inside upload_ids (cold review). Live 261 refuses "none" on ids input (it takes "none" on search input only), so the runner leaves id_file out of the outcome it sends. 261 then keeps the outcome and reads still_left.id_file false. **For a later migration:** take "none" on ids input in switchboard_record_run_outcome, and the runner can then send it as it stands.
- **b. The removal page without delete_id_file.** Chat chooses the steps by the logic run's outcome still_left {class, id_file}, and the queue tool's description now says so. delete_id_file is left out when no Id file is left: write.id_file "deleted" or "none", search input, or an earlier removal page deleted it.
  - **Checked against 261:** its queue, consume and retry want exactly these steps from the same "what is left" query, so 261 and data runs agree.
  - Data runs' rule (deleted, or search input) is the subset 261 covers. 261 also covers a run that never uploaded the file (point a) and a file an earlier removal page deleted.
  - The contract can't see the logic run's record, so it still accepts any of the three step lists. 261 is the gate.
- **c. find_kept_class** starts "Confirm …" and names only what is left. Its three wordings follow the page's steps:
  - "Confirm the class, its test class and the Id file are still in production, at the reviewed commit."
  - "Confirm the class and its test class are still in production, at the reviewed commit." (no Id file left)
  - "Confirm the Id file dataop-ids:<Class>:<run key> is still in production." (only the file left)
- **d. A removal whose delete_id_file fails** reports remove.id_file "left", and the runner and 261 already take that. The page reads "Remove the temporary code: finished: PASS, Id file left", with the left-file line, as a logic data operation does. Its pretend scenario is pretend-remove-temp-code-id-file-left.

**2. The tests-check gap.** The runner needs the tests check on a passing logic pre-check only when the run's steps include run_sandbox_tests. It refuses a tests check from a run whose steps don't include it.
- A records_filter correction page lists only count_filter, save_backup and the six rehearsal steps, so its passing run needs no tests check.
- The tests evidence stays in use, because 261 voids tests only on a code correction.
- Without steps, the old rule holds.

**3. A refused write report.**
- **Before:** a write report the runner refuses for its shape (for example a fractional write.job) was sent to switchboard_record_run_outcome as it stood. 261 then refused it (22P02 or 22023), or, on a shape-free page, kept a malformed record of a real change.
- **Now:** the runner sends only {report_refused: why} (the runner's sentence, at most 300 characters) as the outcome. The run row is already closed with ok false, so 261 takes it on every page that writes:
  - a logic or plain data operation;
  - an undo;
  - a delete page, which marks nothing on a failed run;
  - a removal page, which needs no remove on a failed run.
- The request then says a write may have run and its report was refused. Nothing else from that report is kept.
- **On a logic data operation** (cold review): what is left is unknown, so the outcome also carries class_kept {the request's class, "the runner refused this run's report, so what it left is unknown; confirm in production"}, plus id_file "left" on ids input.
  - 261 takes both, and its still_left reads the class and the Id file left, never a clean record.
  - The removal page's find_kept_class confirms what is really there.
- **Left as it was (cold review, finding 3):** a transient error on that outcome call is only noted on the run, and a retry of a finished run answers before any outcome call. This was so before s41d. A later step could retry the call while a refused report is pending.
- **For a later SQL test:** that live 261 takes {report_refused} on all four writing base_pages. This step's scope has no SQL.

**Pretend scenarios** (simulations touch no org):
- pretend-logic-stopped-before-upload (1a);
- pretend-remove-temp-code-class-only (1b, 1c);
- pretend-remove-temp-code-id-file-left (1d);
- pretend-logic-correction-records-filter (2);
- the existing whole and file-only removal pages (1c).

The runner's refused report (3) is covered by core.test.mjs, since the page shows no outcome it can't read.

**Tests:**
- runner 201;
- mcp 55;
- scripts 77;
- full app 4110 passed, 7 skipped. One test failed on the first full run and did not recur on two reruns; it was not identified.

**Cold review:** one round, by a separate agent. Its fixes are in:
- the logic class_kept and id_file left on a refused report;
- id_file none only with ok true;
- the description says to read still_left;
- tests for undo, delete and a logic pre-check with no steps.

**Deployed (s41d):** mcp v242 and switchboard-runner v32, from a worktree level with main, holding db:deploy for the two deploys only. Each answered its own 401.

### 17.20 s42: migration 262, two follow-ups to 261 in switchboard_record_run_outcome (2026-11-30)

The worktree was level with main. Live switchboard_record_run_outcome was 261's body (md5 66bb54fc…). number-migration printed 262. db:fn:switchboard_record_run_outcome was claimed on its own.

**1. id_file "none" on ids input.**
- It is taken when the run row says ok true and pass false, and the outcome has no job: the run stopped before upload_ids. still_left then reads no Id file, since a file counts as left only on "left".
- It is still refused with a job, on a failed run (ok false), on a run with no pass, and on a run that passed.
- Search input takes "none" only, as before.
- The message keeps 261's opening, "id_file is deleted or left on ids input", so test 12's check still matches.

**2. The job's counts.** Each step is its own statement:
- the object check;
- the keys and the whole-number regex on each count;
- only then the `::bigint` comparison.

A fraction, a string, a negative, ten digits or a null count therefore gets 261's own message (22023).

It is not done with a CASE. In a custom plan the outcome can be a constant, and the planner may fold a CASE's THEN cast before its WHEN is tested, which would raise the cast error anyway.

**3. {report_refused: why}** (the runner's, s41d) needs no change. Test 13 shows 261's checks take it on all four writing pages, and still_left on a logic run reads the class and, on ids input, the Id file as left.

**Everything else in the function is unchanged**, including its grants. Its comment gains one "262:" sentence.

**The build:** 6 statements, no runner reasons, 31 RAISEs and 42 IF conditions clean. The smoke check covers both items in seven calls.

**Test 13:** 2 statements, 1 RAISE, 8 IF conditions. The arrow search finds one line, 261's unchanged `a.payload->>'link_id' = …`, which is left as it is: `->>` binds tighter than `=`.

The runner sends id_file "none" as it stands once 262 is live (the runner step).

**Cold review:** one round, by a separate agent. No bug. It confirmed that no cast error is possible: the cast's statement runs only after the whole-number one. Its fixes are in test 13:
- ids_left_accepted is renamed, since that call returns already;
- the header says eleven digits;
- search input sending "left" is refused.

It also noted, as existing behaviour not from 262: a resend's outcome replaces the earlier one whole, so a run that left its Id file, resent and stopped before upload_ids, would then read no Id file. **For later:** keep an earlier "left" when the same link's outcome is replaced.

**Queued (s42):** 262 for its dry run, action 613bfabb-f070-4757-b87e-274e17fd3b15, 6 statements. Queued, not applied. Test 13 is queued with --test once 262 is applied and Alex asks for it.

### 17.21 s42b: test 13, the runner's id_file none, the object wording, already-gone removals (2026-11-30)

262 is applied: run 53d29b42-93d3-47e1-a9a0-48f6484aa7fc, 6 statements, smoke check passed, CONFORMANT. Live switchboard_record_run_outcome is 262's body (md5 ee98c76f…). **Test 13 is queued with --test** as action 21f90115-a90c-40a8-af60-2b8cd98ea3bc.

**1. The runner sends id_file "none" as it stands** on an ids-input logic run that stopped before upload_ids (ok true, pass false, no job), and 262 takes it. Its acceptance rule (logicWriteProblem) is unchanged and is the same as 262's.
- **Not done (optional):** retrying a transient error on a refused report's outcome call. It doesn't fit cleanly:
  - final() has already closed the run when the call is made;
  - a retry of a finished run answers 400 before any outcome call;
  - so a retry needs the finished-run path to record a pending refused outcome, which is a change to how retries work.

**2. What changes** (whatChanges) names the object through objectName(operation):
- "Pledge (Pledge__c)" with operation.object_label;
- "Pledge__c" without a label, or with a blank one.

It covers every kind (update, insert, upsert, delete, undelete, logic), every undo wording and the delete page's sentence. A multi run names each step's object the same way, by its plural label: "Gifts (Gift__c)", or the API name without one (cold review). The removal page names the class, not the object.

**Other page texts that name the object use the label alone, or the API name without one** (the hub's rule isn't applied to them in this step):
- countSentence, "live records of Gift" (the delete page's: "TEST records of Gift");
- the login steps (login_can_change, login_can_write, login_can_delete, the undelete and logic login words);
- the steps' "Gift records".

Today's /approve/ pages don't use runContract.

**3. A removal that finds the class or Id file already gone** passes (ok true, pass true) with remove {removed: [names confirmed gone], test_count: 0, id_file as found: "deleted" when gone}. The runner and 262 take it on the whole, class-only and file-only pages, and "none" is still refused on a page with delete_id_file.
- **What the page shows:** "Remove the temporary code: finished: PASS", then under "What the run did": "Removed: …", "Tests run in the validation: 0", "Id file: deleted".
- **It does not yet say "already gone".** That wording lives in RunPage.jsx, which isn't in this step's scope.
- **The only signal** is test_count 0 on a page with remove_class. On a file-only page, test_count is always 0, so "already gone" and "deleted" can't be told apart from the outcome alone. A later step would need RunPage.jsx and, for file-only pages, a field from data runs (which 262's remove shape would refuse today).

**4. Pretend scenarios:**
- pretend-logic-stopped-before-upload now shows "Id file: none";
- new: pretend-remove-temp-code-already-gone.

The queue tool's description says both. It also says that a file found already gone is reported "deleted" (and "none" only on a page with no delete_id_file), since 262's still_left counts the file gone only on "deleted".

**Tests:** runner 202, mcp 55, scripts 77, full app 4117 passed (7 skipped).

**Cold review:** one round, by a separate agent. Its fixes are in:
- the description's missing space and its "as found" wording;
- a class-only already-gone test;
- the rule on multi steps.

It also noted, as above, that the page reads "Removed: …" and "Tests run in the validation: 0" for an already-gone removal, until RunPage.jsx is in a step's scope.

**Deployed (s42b):** mcp v243 and switchboard-runner v33, from a worktree level with main, holding db:deploy for the two deploys only. Each answered its own 401.

### 17.22 s43: migration 263, remove.already_gone (2026-11-30)

The shape was agreed by the hub and data runs. Test 13 passed 37 of 37 on live 262. The worktree was level with main.

Live md5s matched before the change: queue db24a3a9, consume e1fea728 and retry d8deb213 (261); record_run_outcome ee98c76f (262). number-migration printed 263. Each db:fn item was claimed on its own:
- db:fn:switchboard_record_run_outcome;
- db:fn:switchboard_queue_run_request;
- db:fn:switchboard_consume_run_link;
- db:fn:switchboard_retry_run.

All four read what is left, so none of the scope's db: items was dropped.

**1. What is left** (the query in queue, consume, retry and record_run_outcome alike):
- A class is closed when an earlier removal page's remove.removed **or remove.already_gone** names it.
- The Id file is closed when one says id_file "deleted" **or has a dataop-ids: name in already_gone**.
- The file is matched by the prefix, as 261's file-only rule already does, since a removal page belongs to one logic run.
- In each body, only that query changes.

**2. A removal page's outcome**, in record_run_outcome: remove {removed, already_gone, test_count, id_file}.
- **removed** is what this run removed; **already_gone** (optional) is what find_kept_class found already gone. Both are lists of non-blank names, at most 50, each at most 120 characters, and the same name is never in both.
- An outcome without already_gone is still taken, so the runner before s43b works.
- The checks run in steps, each its own statement, so a list is expanded only once its type is known (AND has no order).

**3. The Id file:**
- "deleted" or "left" only when this run tried to delete it;
- "none", with the file's name in already_gone, when it was found already gone;
- "none" on a page with no delete_id_file, which can't find a file gone (refused there).

A file-only page names only the Id file in either list.

**Messages:** the existing messages keep the beginnings tests 12 and 13 match: "a removal page's outcome has remove", "remove.id_file is deleted or left" and "names only the Id file". A name in both lists gets its own message ("never both").

**The build:** 15 statements, no runner reasons, 190 RAISEs and 250 IF conditions clean. The arrow search finds only bracketed jsonb key removals. Each of queue, consume and retry differs from live only in the query. record_run_outcome differs in its declarations, the remove block and its two queries.

**The smoke check** runs seven calls:
- already_gone not a list;
- a name in both lists;
- a file found gone reported deleted;
- everything found gone, with still_left false on both rows;
- then queue, consume and retry each refusing by what is left.

**Test 14:** seven logic runs with two removal pages each:
- the old shape;
- everything gone;
- the class gone with the file deleted;
- the class removed with the file gone;
- the class gone with the file left (then a file-only page that finds it gone);
- a class-only page that finds the class gone;
- the refusals.

**Cold review:** one round, by a separate agent. No bug. Its fix is in: the Id file is checked by its exact name.
- record_run_outcome builds the name, dataop-ids:<the class>:<removal_of.run_tag>, and refuses any other dataop-ids: name in removed or already_gone. A misnamed file can then never close the real one.
- The prefix match in what is left then stays safe.
- Test 14 gains two refusals for it.

It also noted:
- `already_gone: null` is refused, so the runner (s43b) leaves the key out rather than sending null.
- Three of test 14's shape refusals would pass on 262 too.
- The runner still refuses "none" on a page with delete_id_file until s43b.

**Queued (s43):** 263 for its dry run, action cacc6a6f-0efd-430c-bddb-9d641e6b04ba, 15 statements. Queued, not applied. Test 14 is queued with --test once 263 is applied and Alex asks for it.

**The cli-workflow skill:** the repo copy is now 2026-11-30b. It adds one paragraph, "no CLI prompt while a message loop between threads is open", after the paragraph on prompts that wait on Alex.

### 17.23 s43b: test 14, the runner and page side of already_gone, the rehearsal commit, "Label (API)" (2026-11-30)

263 is applied: run 7b4f385e-a927-4039-a0e0-399ccf166be3, 15 statements, smoke check passed, CONFORMANT. The four live md5s equal 263's bodies: queue 2a867195, consume dabcaea5, retry 422733fc, record_run_outcome 3cbfa448. **Test 14 is queued with --test** as action 5719ee92-f5e4-4d3e-a59d-cca366602417.

**1. The runner takes remove.already_gone, as 263 does** (runContract's removeResultProblem, which the runner uses).
- The shape is {removed, already_gone?, test_count, id_file}, both lists of at most 50 non-blank names, never a name in both. null is refused.
- The runner checks the Id file by its exact name, dataop-ids:<class>:<removal_of.run_tag>, and refuses any other Id file name.
- A file found gone needs a page with delete_id_file and id_file "none".
- A file-only page names only the file in either list.
- The runner sends already_gone as reported, and leaves the key out when it is empty.

**2. The rehearsal commit** (data runs' w33). On a logic pre-check, or a logic correction that reruns the rehearsal (both are pre-check runs on a logic request), a rehearsal check with no commit, or another commit than operation.class.commit, is refused at the pre-check. The refusal reads:

> the rehearsal check must carry commit: operation.class.commit (<commit>), the reviewed class it rehearsed; it has none. Rehearse that commit and report it as {check: rehearsal, org: sandbox, commit}.

Nothing is recorded, so Approve never meets it first. A non-logic pre-check is unchanged. The queue tool's description says the rehearsal check carries commit, as the tests check does.

**3. The page** shows "Already gone: …" under "What the run did", beside "Removed: …", on every removal page, file-only included. It shows only when the list isn't empty.

**4. "Label (API)"** (objectName) now names the object in:
- the count sentence ("This changes 1,240 live records of Gift (Gift__c) in example-prod.");
- the delete page's count sentence;
- the login steps (login_can_change, login_can_write and login_can_delete, and the undelete and logic words).

The rule is the API name alone without a label, and once when the label is the API name. A multi run's login step and count sentence name each step's object by its plural label the same way ("Accounts (Account)"). countSentence's step detail ("12 Accounts") keeps the plural label alone.

**5. Pretend scenarios:**
- pretend-remove-temp-code-already-gone, now already_gone with id_file "none";
- pretend-remove-temp-code-file-already-gone (new);
- pretend-precheck-logic-rehearsal-no-commit (new), whose page reads the runner's reason.

**6. cli-workflow 2026-11-30c:** "never write a CLI prompt while waiting on another thread", and "owing an answer is different". These replace s43's paragraph.

**Cold review:** one round, by a separate agent. No bug; the runner agrees with 263 on every removal case. Its fixes are in:
- **The tests check carries operation.class.commit too.** It is refused at the pre-check otherwise, since 261's consume needs it at that commit as well, and the description says so.
- The rule runs only when class.commit is a string.
- New tests cover a failed_check rehearsal run, a code correction held to its new commit, and a wrong Id file name in removed.

**Tests:** runner 203, mcp 55, scripts 77, full app 4127 passed (7 skipped).

**Deployed (s43b):** mcp v244 and switchboard-runner v34, from a worktree level with main, holding db:deploy for the two deploys only. Each answered its own 401.

### 17.24 s44: migration 264, what an earlier run left stays left (2026-11-30)

This closes 17.20's open item. The worktree was level with main. Live switchboard_record_run_outcome was 263's body (md5 3cbfa448). number-migration printed 264, and db:fn:switchboard_record_run_outcome was claimed on its own.

**What changes.** When a resend's run replaces a logic data operation's outcome (another run of the same link), record_run_outcome first reads what the earlier outcome still left. It reads it exactly as still_left does: less what removal pages confirmed gone, through remove.removed, remove.already_gone or id_file "deleted". Then:
- **A class still left** that the new outcome doesn't leave itself (no class_kept, and not kept by the setting with a job) goes on the new outcome as class_kept. It is the earlier class_kept, or one saying "an earlier run of this data operation left it in production; it still needs removing".
- **An Id file still left** that the new outcome doesn't report as left goes on as id_file "left". The run's own report is kept as id_file_reported (null when it had none).
- **left_kept_from_run** names the earlier run whenever something is carried.

What the new run left itself counts as before, so a resend may record that it left more. The run's own report is otherwise stored as sent.

**Only record_run_outcome changes.** Queue, consume and retry read what is left from the stored outcome, so the carried fields keep the class and the file left for them too. No other db:fn item was needed.

**The build:** 6 statements, no runner reasons, 29 RAISEs and 48 IF conditions clean, no unbracketed arrow before an operator. The body differs from live only in the declarations and the merge before the update. The smoke check makes two checks: a resend keeps what the first run left; after a removal page closes it, a later resend keeps nothing.

**Test 15** covers six logic runs:
- a: both left, kept through a resend, closed by a removal page, then nothing kept;
- b: only the file left;
- c: the class kept by the setting;
- d: a resend that left more;
- e: a resend that left the file itself;
- g: a removal page removed the class and left the file.

**Cold review:** one round, by a separate agent. No bug. Its fixes are in:
- the generic class_kept reason no longer ends "it still needs removing", which the page adds;
- left_kept_from_run names the run that first left it, on a chain of resends;
- left_kept_from_run and id_file_reported are refused from a run;
- test 15 gains its own class_kept winning, id_file_reported null for a resend with no id_file, a two-resend chain, the refused keys, and case g in the first-run check.

**Open, for a later step:** a resend that leaves more after a removal page has confirmed something gone is not counted. Any earlier removal page naming the class, or deleting the file, closes it for good in the "what is left" query in all four functions. Counting only removal pages recorded after the run that left the item would touch queue, consume and retry too.

**Not changed:** the page shows a carried class or file as this run's, without "kept from run …". That is a front-end follow-up.

**Queued (s44):** 264 for its dry run, action a0c5da5a-1e94-44aa-89cd-b81f88db779e, 6 statements. Queued, not applied. Test 15 is queued with --test once 264 is applied and Alex asks for it.

**s44b (2026-11-30):**
- 264 is applied as run a90c8ae5-7d92-40cf-b56c-072e42433b39: 6 statements, smoke check passed, CONFORMANT.
- Live switchboard_record_run_outcome equals 264's body (md5 62f79cca).
- Test 15 is queued with --test as action 3b213bc2-c2bd-43af-9cff-c2dcd6b4a465. Its result is not in yet.
- The skill's s44 sentence now reads "START NEW CLAUDE AI THREAD; a paste into any other thread …", with a lower-case "a".

**cli-workflow 2026-11-30d:**
- "PASTE INTO THE CLAUDE THREAD: <name and code>" replaces "IN THAT SAME CLAUDE AI THREAD".
- "CLAUDE THREAD" is used for other actions in a thread.
- The old phrase remains only inside the version line that names the change.

### 17.25 s45: data runs' step texts by kind (2026-11-30)

The texts are approved by the hub and taken as written. They live in runContract's KIND_STEP_TEXTS, keyed kind, then page, then step code, and are read by stepText(s, r). groupedSteps uses stepText; the group and org stay the code's.
- **Pages:** "precheck" covers the pre-check page and a correction page, whose steps are the pre-check's reruns. A rerun request is a pre-check page. "dataop" is the data operation; "undo" is the undo page.
- **Kinds:**
  - multi: eight pre-check steps, and automation_unchanged on the data operation;
  - delete: save_backup, and skip_edited on the undo;
  - insert: seven pre-check steps;
  - undelete: save_backup and delete_test;
  - upsert: six pre-check steps.
- The insert and upsert login steps name the object "Label (API)".
- Every other kind, page and code keeps the shared words. For example, an upsert's delete_test still reads "Delete the TEST records.", since no upsert text was given for it.
- **No clash with a contract rule:** the contract lists no steps per kind apart from the logic, delete and undelete codes, so every text applies wherever its kind lists the step.
- **Only the run page shows these words** (groupedSteps). The queue tool, the runner and the mcp description quote none of them, so the mcp description is unchanged.
- **Pretend scenarios** (new): pretend-precheck-insert, pretend-precheck-upsert and pretend-precheck-multi, each made from its data operation scenario. The existing delete and undelete pre-checks, the multi data operation and the delete undo show their new words.

**Item 2, the upsert undo (data runs' w27).**
- requestProblems has refused an upsert undo without counts.update and counts.create since s39 (commit 7ad90a9, 2026-11-28 10:07 PST, deployed as mcp v239). Both the queue tool and the correct tool run it first. Test: only counts.expected and undo_up_to is refused.
- **Read only:** project sb3_walk-m2p has two w27 undos, uh27 (18:11 UTC) and uh27s (18:34 UTC). Both were queued after that deploy, and both are stored with update 3 and create 2.
- So nothing stored was accepted without the two counts; any earlier w27 attempt was refused and left no row.
- **The one gap:** the database's queue function doesn't check the two counts itself. Only the contract does, before every queue through the tools. Closing it needs SQL, which this step's scope doesn't have.

**Tests:** runner 203, mcp 55, scripts 77, full app 4174 passed (7 skipped). All 26 texts are tested by kind and page, and the page tests render each kind.

**Cold review:** one round, by a separate agent. No bug; all 26 texts match character for character. Its fixes are in: a rendered test of an insert's expired-checks rerun listing the insert's words, and the comment naming the rerun request.

**Deployed (s45):** mcp v245 and switchboard-runner v35, from a worktree level with main, holding db:deploy for the two deploys only. Each answered its own 401.

### 17.26 s46: migration 265, several queries in one sf_read (task 5.pg1, 2026-11-30)

The database side of data runs' slice 5 (O42 to O49). No deploy; 265 is queued for its dry run.

**Live, read first.** The constraint switchboard_actions_sf_read_payload is exactly 240's. Under it, at level ids, filters may name any field (235); the helper limits them, and fields are only Id, CreatedDate and LastModifiedDate. switchboard_take_sf_result is 233's. 246 is the sf_datawrite Id rule and doesn't touch sf_read. 38 stored sf_read rows, the longest 547 characters.

**What 265 does.**
1. **switchboard_sf_read_payload_ok(jsonb).** Immutable; returns false and never raises. The constraint now calls it.
   - A single read is 240's expression, unchanged, except the limit: 32,000 characters, not 8,000.
   - {alias, production, queries}: 1 to 10 queries. Each one is checked as a single read made from its own keys plus the payload's alias and production, so each level keeps today's rules.
   - On top of that: label (1 to 60, no control character, not blank, unique); filters as a flat list (as today) or a tree (O43); group_by (O44).
2. **switchboard_sf_results:** query_index (0 to 9), label, ok, reason. unique (action_id, query_index) replaces unique (action_id). reason is set exactly when ok is false.
3. **switchboard_sf_read_log:** group_by (a list, or null); filters may be a list or a tree.
4. **switchboard_take_sf_result.**
   - A read with queries returns {action_id, results: [{index, label, ok, count, rows, truncated, production_full_data, reason when failed}]}, ordered by index, and deletes them all.
   - Until every query has stored its row, it returns null and deletes nothing (the cold review's fix). An expired row counts as missing.
   - A single read returns today's object, from query_index 0.
5. A smoke block, undone, then the conformance check.

**Queued (s46):** 28 statements, action 422296b1-e7ec-4c78-a990-491adc7ed75e. Not applied.

**Cold review:** one round, by a separate agent, with no bug in the payload rules, the constraint swaps or the test's expected values.
- **Fixed:** a take could return part of a read and delete it. Fixed as above, and test 16 checks it.
- **For s47:** get_switchboard_sf_result reads only rows and row_count, so it must learn the results shape before any read with queries is queued.
- **Kept, beyond the contract's words:**
  - each group_by field may appear only once;
  - a label may not be blank;
  - "printable" means no control character.

**Applied (s47):** run 15047ad0-7ce7-428c-99c2-30041a3f3b65, 28 statements, smoke check passed, CONFORMANT. The live payload and take function bodies equal 265's (md5 e4dd3f25… and 759e55a3…). Test 16 queued with --test, action 3b1d702d-61d4-4ba5-aeaf-3a6d63206198.

**Test 16 fixed (s47b).**
- **What happened:** run a7175a9b-5f87-47ec-91ad-d87c171dd65f failed to parse, with "mismatched parentheses", and no statement ran.
- **The fault:** 32 payload cases, m_flat_eleven to m_group_by_not_list, had one extra ")" before their allowed flag (m_tree_20 and m_tree_21 had two). That closed the case's jsonb_build_array early. Each fix removes only the extra closers at the end of the case, so every case keeps its nesting and meaning.
- **Proved two ways:**
  - Brackets counted per statement, outside strings and comments: 0 unbalanced.
  - Postgres 17's own parser (libpg_query, @libpg-query/parser 17.8.0) parsed the file, then the DO body as PL/pgSQL, including the SQL inside each expression: 2 statements, 1 body, 77 expressions.
  - The check refuses a copy with the old extra bracket ("mismatched…") and one with a bad expression.
  - 261 to 265 and tests 12 to 15 parse clean too.
- **Requeued:** action e63df4e2-523c-4cef-8f2c-2b3173ff1c8e.
- **Why s46's checks missed it:**
  - The splitter treats a DO block as one opaque statement.
  - The RAISE, IF and arrow checks match patterns; none counts brackets or parses PL/pgSQL.
  - 265's own smoke block ran at its dry run, but test 16 doesn't run until it is queued.
- **From now on:** every SQL file is parsed with libpg_query, bodies included, and its brackets are counted per statement, before it is queued.

### 17.27 s47: the runner, tools and approve page for several queries (task 5.pg1, 2026-11-30)

**O46, the runner's /sf-result.** A payload with queries takes {action_id, run_id, ok, summary, production_full_data, results}.
- **Refused (400), nothing stored or logged:**
  - a top-level level, object, objects, rows or count;
  - not exactly one result per query, each index 0 to M-1 once, each label its query's;
  - an unknown key;
  - a ran result with a reason, or a failed one with rows;
  - a reason other than Salesforce's status and error code (`^([0-9]{3} )?[A-Z][A-Z0-9_]{1,79}$`, e.g. "400 INVALID_FIELD");
  - a grouped count over 200 rows, or a row that isn't exactly {<field> or <field>_year and <field>_month, count} with count whole;
  - ok false with results.
- **Stored:** one switchboard_sf_results row per result (query_index, label, ok, reason; a failed query has rows [] and row_count 0). It is one insert, so all or none. Rows are capped at 1000 and marked truncated.
  - production_full_data is per query: level data and production (the payload's or the body's stamp).
  - Then one read-log row per query, each with its own level, object, fields, filters as asked, group_by, query_text (a result's optional query), and row_count or error.
- **ok false (refused before reading):** nothing stored, one failed log row per query. The kill switch does the same.
- The run is untouched. A single read's body, rows and reply are unchanged; a single read that sends results is refused.

**O48, the line.**
- /result for a read with queries adds line "sf <id> done: N of M queries", N counted from the read log's ran rows (deps.sfQueriesRan), or "sf <id> failed".
- A single read's /result reply is unchanged.
- **The chat line itself is posted by the extension** (switchboard repo, bridge-core gitOutcomeLine and postLineShape), which today builds "sf <id> done" and refuses any other shape. Posting the new line needs a switchboard step; until then the chat still gets "sf <id> done".

**O47, queue_switchboard_sf_read.**
- sfReadPayload takes {alias, production, queries} and checks each query by today's level rules (sfReadLevel, the old body), then its label, filters (a list or a tree) and group_by. Each refusal names the query by number and label.
- It mirrors 265's function, including the field-once and not-blank rules.
- The length is measured as Postgres prints jsonb, at 32,000 characters, for single reads too.
- One bad query refuses the whole read, before anything is queued.
- The headline is "SF READ OF N QUERIES ON <org>: "a", "b", "c" AND k MORE, READ ONLY", led by PRODUCTION FULL DATA when any query is data on production.
- One queue log row per call (level, object and filters null), so the budget counts a read of several queries once.
- The mcp schema adds queries and makes level optional; the description gives the shapes, the limits and the line.

**O47, the approve page.**
- For a read with queries:
  - an orange "Production, read only" or sky-blue "Sandbox, read only" banner naming the org once;
  - one red PRODUCTION FULL DATA banner when any query is data on production;
  - the queries numbered, each with its label, "Level <level>, <object>: <fields>, up to N rows" or "count" or "count by A, B by month", and "Filters: …" in words ("not in (…)", "starts with", "contains", "ends with", "and", "or", "not", nested groups bracketed).
- A single read's page is unchanged.
- Screenshot: desktop Chrome against the worktree's dev server. The runner's /preview was answered by a scratchpad script, and nothing reached Supabase or the runner.

**O48, get_switchboard_sf_result.** A take with results returns {stamp?, action_id, results: [{index, label, ok, count, rows, truncated, production_full_data, reason when failed}], note}. 265's action_id and production_full_data are kept. A single read is unchanged.

**O50.** salesforce-workflow's reads section and version 2026-11-30a (several queries in one read). The overwatch skill is at 2026-11-30a with the two bullets.

**Cold review (s47):** one round, by a separate agent. No bug in the main paths; the tool's rules match 265's function, and every row the runner writes passes 265's checks.
- **Fixes in:**
  - /result never fails on the count: an unreadable or impossible N gives today's "sf <id> done", and the run still closes.
  - A failed read-log write after the results are stored is reported as log_error, not turned into an error that a retry would meet as 409.
  - The length check prints numbers as Postgres does (1e-300 is 302 characters), so a payload short in JSON but long to the database is refused with a reason.
  - The single read's reply test now checks the whole reply.
- **Checked, not changed:**
  - The review thought U+2028 and U+2029 count as control characters to the database. The live database says they don't (and that U+0085 does), which matches the tool's range.
  - A single read that sends results is refused (400): a deliberate guard, so a helper can't mix the two bodies.

**Decisions.**
- **The single read is unchanged.** A tree, "not in", "like" and group_by are for queries only. Today's helper and runner never send them.
- **Condition fields at ids stay as today.** The database allows any field (235), and the helper limits them. O43 says "as today", and that is today.
- **32,000 applies to a single read too.** It is the one payload limit.
- **The take adds two keys O48 doesn't list.** action_id at the top, and production_full_data on each result, so the PRODUCTION FULL DATA stamp is never lost.
- **The 200-row cap on a grouped count is the runner's (s47).** A result row doesn't say whether it is grouped, so the database keeps the 1000 cap.
- **The runner needs no change for 265.** Its plain inserts default to query_index 0, ok true, and a second store still gives 23505. Writing one result row and one log row per query is s47.

**Test 16 (after 265 is applied).**
- About 75 payload cases through the function, and every stored read allowed.
- Queueing through the helper, with a repeated label refused.
- Each result check refused.
- The take's order, exact shape, delete and take-once, for both forms.
- The log's tree and group_by.
- Comments, grants, the unique swap, and conformance.

### 17.28 6.pg2: the manifest, the module's step texts and the reads-and-writes section (task 6.pg2, s48, 2026-12-01; a plan only)

The prompt called this section 17.27. That number is s47's, so this is 17.28.

**Source.** Data runs' share for rule 4 (sb3_dataruns-t8m, switchboard commit 999c361), items 1 to 9, taken as written. The module's code is in the switchboard repo:
- sb/lib/sfrun.mjs builds the window;
- sb/lib/sfrun/ledger.mjs holds runManifest, identityLine and manifestLines;
- s48c adds `sb manifest <request.json> [--pre-check <run folder>]`.

#### 17.28.1 Each share item in pages' code

**Item 1, request.manifest. The check goes in the tool, not SQL.**
- **What:** runContract.js gets manifestProblems(r), the share's refusal list, one sentence per problem. requestProblems calls it for every page (precheck, correction, dataop, undo, check, delete_test_data, remove_temp_code), so both the queue tool and the correct tool refuse before the database. Pretend requests need one too, since the module builds one for a pretend run.
- **Beyond the share's list:**
  - a top-level key outside the version 1 shape is refused;
  - so is a key in pc other than files and file_of_rows;
  - "says production anywhere" means any string in the manifest matching /production/i, when no org in request.orgs has org_type production.
- **Why not SQL, like switchboard_sf_read_payload_ok:**
  - The page must give the same reason when it shows a stored request (17.28.4), so the check has to be JavaScript. A SQL copy would be a second copy to keep in step.
  - Stored requests have no manifest, so a constraint would have to be NOT VALID.
  - sf_read's rules were already a table constraint (240), so 265 extended one. Run requests have never had a SQL shape check beyond what the queue function checks; the tool is the gate, which is the gap 17.25 named. A SQL backstop for both can come in one later migration. 6.pg2 doesn't need it.
- **Pages' own /run-sim scenarios** are never queued. Each carries a hand-written manifest built from the share's two examples, and each passes manifestProblems.

**Item 2, the step texts.**
- groupedSteps(r) takes each step's text and group from manifest.steps[i], word for word.
- The org pill still comes from the step code (a rehearsal step can never show a target pill), worded per item 6.
- KIND_STEP_TEXTS and the text functions in STEPS and PAGE_STEPS go, since nothing shows them any more. STEPS keeps group and org, because requestProblems' code checks use them.
- A request without a valid manifest shows no step texts (17.28.4).

**Item 3, "What this run reads and writes".**
- runContract gets manifestView(r), which returns the share's lines in order:
  - Reads in <org>;
  - Writes in <org>;
  - "Known before you approve: …";
  - "On your PC: …", with "the file of rows read from <file_of_rows>" when that isn't null;
  - "To Alfred: …" joined by "; ";
  - then identity_line.
- RunPage shows them as a section above "This run will:", before Approve, on every page kind.
- The count words are the module's manifestLines words: records to change, to update, to create, children deleted with them, links cleared, links blocking the delete, and "fields an empty cell blanks: Phone on 2, Email on 1" or "none".

**Item 4, counts before Approve.**
- **The page:** counts come from manifest.counts only. knockOnLines (it reads r.counts.children, links_blanked and links_blocking) leaves the data operation page so the counts don't show twice; readsView (the pre-check's run.reads) stays on the pre-check page.
- **The runner:** readsProblem (runContract, bundled by the runner) must accept {blank_fields: {field: whole number}} on an upsert's pre-check. Today it refuses reads from any kind but a delete or an undelete, so once s48c's goodReads sends blank_fields, every upsert pre-check's result would be refused (400). It only accepts more, so it ships **before s48c**, in 6.pg2a, not 6.pg2b (cold review; Q6 settles the exact shape first).

**Item 5, the sample.** The page already shows the sample as stored and never asks for a name. No change, apart from a render test of a Contact sample with no Name.

**Item 6, never "production" for a sandbox.**
- **The rule:** the word comes from the target's org_type in request.orgs. Two new helpers do it:
  - targetWord(r) gives "production" or "sandbox";
  - orgWord(stepOrg, r) maps a step's or a check's 'production' to targetWord(r). The module labels every check but the rehearsal's "production" (share item 6).
- **Every place it changes:**
  - **The org pill** on each step.
  - **bannerLines and approveLabel on a correction:** touches(r, type) reads the steps' code orgs on a correction page only (a pre-check reads orgs[].org_type, which is right), so a sandbox-target correction gets a "production" banner and label.
  - **afterApproveLines:** "runs the production pre-check first", "the production checks", "Nothing in production changes."
  - **approveLabel:** "on PRODUCTION" for undo and check, whatever the target. A removal page is production-only (removePageOrgProblem), so its label stays.
  - **RunPage.jsx's selected-by row:** "Production: <text>" beside a sandbox_text, on a sandbox target.
- checkLine, checkWord, runLine and runEnd hold no "production" word (cold review), so the check rows and the run summary need no change. Any org label the result itself carries is mapped through orgWord where the page prints it.
- **GROUPS' "Production pre-check"** no longer shows, because the heading is manifest.steps[i].group.

**Item 7, the full path, and read_back by kind.**
- When the manifest is valid, selectedByText's file line uses manifest.pc.file_of_rows instead of the bare operation.file.
- read_back's words come from manifest.steps like every other step's, and the page words none.

**Item 8, the restore pages go.**
- **runContract:**
  - OPERATIONS loses undelete. A request for one is refused: "An undelete is no longer offered: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC. No link was issued."
  - requestProblems refuses an undo page whose operation.kind is delete, in the same words.
  - Gone with them: UNDO_KINDS' delete; UNDELETE_PRECHECK_STEPS and its KIND_STEP_CHECKS; the undelete branches of loginCanWrite, rehearse_operation, rehearse_undo, writeStatement and whatChanges; daysLeftLine; undoHasDeadline; and undoClosedReason's delete deadline.
- **The runner:** readsProblem loses its undelete branch.
- **simulation.js:** dataop-undelete, precheck-undelete, pretend-undo-undelete and the delete's undo scenarios go.
- **mcp:** the undelete and delete-undo sentences leave queue_switchboard_run_request's description.
- **A stored undelete or delete-undo request** opens with "No longer offered: the module refuses this kind of run. Nothing runs.", and no Approve.
- **A delete's own undo line** becomes "Undo: by hand. A restore is done in the Salesforce Recycle Bin; the full backup is saved on your PC." Its undo.level is then backup_only, not standard (H1).
- **The database:** the queue and correct functions keep their undelete branches, now unreachable through the tools. As with 17.25's gap, a later SQL step can take them out.

**Item 9, timing.** See 17.28.4.

**What doesn't change:**
- **The runner** imports runContract (checkLine, checkResultProblem, classKeptProblem, readsProblem, removeResultProblem), bundled at deploy. So every runContract change deploys switchboard-runner with mcp, even where the runner's own code is unchanged.
- **switchboard-run-pages** imports nothing from runContract, and its preview returns the request whole. The manifest is part of the request, so the fingerprint covers it and an Approve is bound to the manifest Alex saw. No change and no deploy.
- **ApprovePage** gets no change. Its actions (sf_read, sf_dataquery, sf_datawrite, sf_dataop) aren't run requests and carry no manifest, and its banners already follow org_type (dataquery, datawrite) or the production flag (sf_read). sf_dataop's page retires with C2.

#### 17.28.2 Corrections: the call shape

- **Today:** correct_switchboard_run_request takes the whole corrected request from the thread. The thread already holds the request before the call, so the simplest shape is one call: run `sb manifest` on the request about to be sent, put the output in request.manifest, and call.
- **What the thread can't see:** the request as the database stores it. The page is "correction" when the edit kind reruns a check; a wording or allows edit keeps the row's page as it is, which may already be "correction". The database, not the tool, adds changed.edit_kind and from_version.
- **And what it becomes afterwards.** Once a correction's reruns pass, switchboard_record_run_evidence puts the page and steps back from base_steps, but leaves the manifest as the correction's (cold review). The data operation would then carry a manifest of the wrong steps and counts, so the page offers no Approve and the module refuses it. So a correction carries two manifests: manifest (the correction page's) and base_manifest (the page it returns to). The database keeps base_manifest beside base_steps, and record_run_evidence swaps it in with them (17.28.5).
- **The proposal, which is the hub's shape with no new parameter:**
  - A call with no manifest, or one that fails manifestProblems against the request as it will be stored, is refused before the database.
  - The refusal carries that stored request as JSON, and for a correction page also the request it returns to, with "Run `sb manifest` on each and call again with their output as request.manifest and request.base_manifest."
  - So the first call is the unconfirmed one and returns the corrected request; the second is the confirmed one, with the manifest attached. Nothing reaches the database before the manifest is there.
  - A separate confirm flag would add a parameter and a preview path, and would gain nothing.
- **The database:** switchboard_correct_run_request compares every key outside c_words. A correction that changes the steps or counts changes the manifest, so without the migration (17.28.5) it is refused as a change outside its kind.
- **How the module knows a correction:** isCorrection is page === "correction" (sb/lib/sfrun/correction.mjs), so `sb manifest` needs page set as stored. The refusal's JSON carries it.

#### 17.28.3 rerunRequest follows the module's order

- **The bug:** a delete's rerun lists count, count_children, check_blanked_links, check_blocking_links, login_can_delete, list_automation, save_backup and so on. The module runs count, login_can_delete, list_automation, save_backup, count_children, check_blanked_links, check_blocking_links (the share's example; save_backup before count_children, as the s48a review found).
- **The fix:** one constant in runContract, PRECHECK_ORDER, in the module's order by kind:
  - update, insert and upsert: count_listed or count_filter, login_can_change, list_automation, save_backup, create_test, rehearse_operation, rehearse_undo, then delete_test or keep_test (as today);
  - delete: count, login_can_delete, list_automation, save_backup, count_children, check_blanked_links, check_blocking_links, create_test, rehearse_operation, rehearse_undo (until s48d, Q3), then delete_test or keep_test;
  - logic: LOGIC_PRECHECK_STEPS, unchanged;
  - undelete: its branch goes in 6.pg2c, with the operation.
- The cold review confirmed the delete order against the module's PRECHECK_STEPS, which orderProblem enforces (sb/lib/sfrun/precheck.mjs).
- rerunRequest builds from PRECHECK_ORDER. requestProblems then refuses a non-logic pre-check, and a correction, whose steps are out of that order, as it already does for a logic run.
- simulation.js's DELETE_PRECHECK is in the old order and is reordered with it, or the new rule would refuse its scenarios.
- **The rerun's words.** The expired-checks rerun is never queued: Alex clicks "Run the pre-check and rehearsal again" on the data operation's page. The page lists what that will do from rerunRequest(r), and now needs the module's words for it.
- **The module doesn't run it as a pre-check today** (cold review). Nothing in sb/lib reads link.rerun_action_id. pageOf is base_page ?? page, so the rerun reaches the module as the data operation and stops at "checks expired". So rerun_manifest isn't only a format: it needs the module to run the rerun as a pre-check (Q4).
- rerunRequest returns { ...r, page: 'precheck' }, so today it would carry the data operation's own manifest. It must put rerun_manifest in its place.
  - The proposal (Q4): a data operation carries request.rerun_manifest, the manifest of rerunRequest(r). The thread builds it with `sb manifest`, or `sb manifest` adds it itself for a data operation.
  - manifestProblems checks it against rerunRequest(r).
  - The queue tool refuses a data operation without one, and the refusal carries rerunRequest(r) as JSON, the same shape as 17.28.2.
  - Without a valid one, the rerun isn't offered, and the page says why.

#### 17.28.4 Deploy order, and requests queued before the deploy

- **Today a manifest goes through untouched.** requestProblems has no top-level key list and the queue function has none, so a thread can put request.manifest in from s48c on, before pages deploys. Only a correction that changes the manifest is refused, at the database's c_words diff. So the migration goes first: before s48c it is harmless, since it only lets a correction change three more keys and puts back one more on return.
- **The deploy waits for s48c.** Pages' refusal of a request without a manifest, and the page changes, are deployed only after s48c is on switchboard's main and installed. Before deploying, the build step checks four things, read-only:
  1. `git -C C:/Users/Alex/projects/switchboard log main --oneline --grep s48c` shows data runs' s48c commit.
  2. `git -C C:/Users/Alex/projects/switchboard grep -n manifest main -- sb/sb.mjs` shows the manifest command.
  3. The installed copy has it: `git -C C:/Users/Alex/projects/switchboard merge-base --is-ancestor <s48c commit> <the commit in %LOCALAPPDATA%\Switchboard\version.json>`.
     Today the installed copy is a5add40, which predates s48b's ledger.
  4. `sb manifest` on one of pages' fixture requests prints a manifest that passes manifestProblems. This proves the two shapes agree, and catches pc.folder (Q1).
  If any check fails: build and test, deploy nothing, and stop.
- **A request queued before the deploy, without a manifest.**
  - The page shows "This request has no reads-and-writes section from the module: it was queued without a manifest." It offers no Approve, no Try again and no rerun, and never shows an empty section.
  - To run one, the thread makes a wording correction that adds manifest, and rerun_manifest on a data operation. A wording correction reruns nothing and keeps the passed checks, so a data operation keeps its pre-check. It needs the migration.
  - Q5: does s48c refuse a missing manifest at run time? Either way pages offers no Approve.
- **Before the deploy,** the build step lists the open links on requests without a manifest (get_sql_read: links neither used nor voided). Its report names them, since their pages lose Approve.

#### 17.28.5 Migration: yes, one

- **What:**
  - switchboard_correct_run_request: 'manifest', 'rerun_manifest' and 'base_manifest' added to c_words; it keeps base_manifest when it stores a correction page.
  - switchboard_record_run_evidence: when it puts back page and steps from base_steps, it puts manifest back from base_manifest and removes base_manifest, as it does base_steps (cold review).
- **db: items:** db:fn:switchboard_correct_run_request, db:fn:switchboard_record_run_evidence, and db:migration:NNN from number-migration at the step. No db:table item, since no table changes.
- **Tables it touches (the SQL line):** switchboard_run_requests, switchboard_run_links, switchboard_code_reviews, switchboard_actions, switchboard_runs.
- **Files:**
  - supabase/migrations/_pending_sb3_pages-h6v_manifest_words.sql, numbered at the step;
  - test 17, supabase/tests/sb3_pages-h6v/17_manifest_words_test.sql.
- **What test 17 checks:**
  - a wording correction adds a manifest;
  - a records correction changes manifest.counts;
  - a correction whose reruns pass goes back to its base page with base_manifest as its manifest;
  - a correction changing a key still outside c_words is still refused;
  - the function's comment and grants are unchanged;
  - conformance.
- **Not in SQL:** the manifest's shape (17.28.1) and the undelete refusal. Both are the tool's, like 17.25's gap.
- **The preview needs nothing,** since it returns the request whole.

#### 17.28.6 Size: over 1.75 steps

- **Why:** 6.pg2 is more than one build step:
  - the migration and test 17, which need the database's just-in-time steps;
  - the manifest check, with both tools' refusal shapes;
  - the page's section and step texts;
  - the sandbox wording in about eight places;
  - rerunRequest and rerun_manifest;
  - a manifest on every /run-sim scenario, about 45, and the render tests that assert Approve on them;
  - the runner's readsProblem and the mcp description;
  - the restores removed, gated on s48d.
- **The proposed split:**
  - **6.pg2a,** the migration and test 17, and readsProblem accepting an upsert's blank_fields, deployed before s48c. It can go once Q6 is answered.
  - **6.pg2b,** the manifest, the texts, the section, the wording, rerunRequest and the correction shape. Built now, deployed after s48c (17.28.4).
  - **6.pg2c,** the restores removed. Deployed after s48d, or with 6.pg2b if the hub wants pages to refuse before the module does (H2).
- No estimate is recorded. The scope blocks are in the progress file's "Next step's scope".

#### 17.28.7 Open questions

**For data runs:**
- **Q1:** runManifest today differs from the version 1 shape in three ways. Does s48c match the shape, or does the shape change? Pages refuses keys outside it.
  - it returns pc.folder;
  - writes entries may carry count;
  - it leaves out file_of_rows when there is no file, where the shape wants null.
- **Q2:** answered from the code (17.28.2): page "correction".
- **Q3:** does s48d take rehearse_undo out of a delete's pre-check codes? If so, pages refuses it on a delete from 6.pg2c.
- **Q4:** rerun_manifest on a data operation: agreed? The module today runs a data operation's rerun as the data operation and stops at "checks expired", so will it run the rerun as a pre-check and check rerun_manifest then? Should `sb manifest` add rerun_manifest itself? And base_manifest on a correction (17.28.2): will `sb manifest` build it from the request a correction returns to?
- **Q5:** does s48c refuse a request with no manifest, or only one that differs?
- **Q6:** is an upsert pre-check's result.reads exactly {blank_fields}, or does it go beside other keys?

**For the hub:**
- **H1:** a delete's undo: level backup_only, with the "by hand in the Recycle Bin" line?
- **H2:** pages refuses an undelete and a delete's undo at 6.pg2b's deploy, or waits for s48d?

**Cold review (s48):** one round, by a fresh read-only agent. Its findings are taken in above:
- **Must-fix:** a correction's return to its base page kept the correction's manifest (base_manifest, 17.28.2 and 17.28.5).
- **Must-fix:** the upsert's reads would be refused from s48c (moved to 6.pg2a).
- **Should-fix:** the module doesn't run a rerun as a pre-check, and rerunRequest must swap in rerun_manifest (17.28.3, Q4).
- **Should-fix:** item 6 corrected: touches is wrong only on a correction; the check rows and summary hold no "production"; the selected-by row added.
- **Should-fix:** a correction's stored page corrected, and Q2 answered from the code.
- **Should-fix:** simulation.js's DELETE_PRECHECK reorders with the rule.
- **Notes:** knockOnLines' source corrected; the undelete branch belongs to 6.pg2c; Q1 widened.
- **Checked, no change:** the delete order matches the module's PRECHECK_STEPS; c_words is the only gate on a correction's keys; neither queue has a list of allowed keys; the fingerprint covers the manifest; run-pages imports nothing from runContract.
- 266 stays named ahead of number-migration, guarded by "stop if it isn't 266", so the plan guard can see the file.

### 17.29 s49: 6.pg2a, migration 266 and an upsert's blank_fields (task 6.pg2a, 2026-12-01)

#### 17.29.1 The answers (final)

**From data runs:**
- **Q1:** s48c builds request.manifest version 1 exactly as the shape is written: pc.file_of_rows is null when there's no file (an undo's is null), there is no pc.folder, and writes entries are {org, what}. No widening.
- **Q3:** s48d takes rehearse_undo out of a delete's pre-check codes (6.pg2c).
- **Q4:** comes in data runs' s48d. 6.pg2a doesn't depend on it.
- **Q5:** the module refuses both a request with no manifest and one whose manifest differs.
- **Q6:** an upsert pre-check's result carries reads exactly {blank_fields: {field: n}}: field names, counts of 1 or more, and no other keys beside it. It must be live before data runs' W6c.

**From the hub:**
- **H1:** yes. A delete's undo is level backup_only, with the line telling Alex to restore by hand in the Salesforce Recycle Bin.
- **H2:** yes. Pages refuses an undelete and a delete's undo at 6.pg2b's deploy, without waiting for s48d. 6.pg2c deploys with 6.pg2b.
- **Sizes:** 6.pg2a 1.25, 6.pg2b 2, 6.pg2c 0.75.

#### 17.29.2 Migration 266 (queued, not applied)

- **Live first.** Both live bodies are 261's exactly (prosrc md5 e5285a0e and c82904b5), so 266 is 261's text with only these lines changed:
  - **switchboard_correct_run_request:** c_words gains manifest, rerun_manifest and base_manifest.
    - A wording edit on a correction page keeps the stored base_manifest unless it sends one.
    - A wording edit elsewhere drops a base_manifest it sends.
    - An edit that reruns a check stores only the base_manifest it sends. A stored one may describe other counts, so it isn't kept.
  - **switchboard_record_run_evidence:** on the return to the base page, manifest becomes base_manifest. With no base_manifest, the correction's manifest is taken out. base_manifest goes, as base_steps does.
- **Grants** are restated as 261 has them, and anon gets nothing. Each function's comment gains one "266:" sentence.
- **A smoke block, undone:**
  - a records correction with a changed manifest and a base_manifest;
  - a wording edit keeping the stored one;
  - a key outside c_words still refused;
  - the return taking base_manifest.
  Then the conformance check.
- **Checks before queueing:** Postgres 17's parser (libpg_query) parsed 9 statements, 4 PL/pgSQL bodies and 290 expressions. Brackets counted per statement: 0 unbalanced. Both checks catch a copy with one extra bracket. The numbered file is byte-identical to the checked draft.
- **The pending file:** it held only a header. The draft was built and checked in the scratchpad by a script that applies each change to 261's text as an exact, single replacement. The pending file was then deleted.

**Test 17** (supabase/tests/sb3_pages-h6v/17_manifest_words_test.sql) has 16 checks:
- a: a records correction with a manifest and base_manifest is accepted and stored;
- b: wording keeps, or replaces, base_manifest;
- c: a key outside c_words is refused;
- d: the return takes base_manifest;
- e: a return without base_manifest drops the manifest;
- f: a wording edit on a pre-check changes manifest and rerun_manifest, and drops base_manifest;
- g: a second rerun correction drops a stale base_manifest;
- h: a request with no manifests is unchanged;
- the comments, the grants and conformance.
It parses clean (87 expressions, brackets balanced). It is queued with --test only after 266 is applied.

#### 17.29.3 An upsert's reads.blank_fields

- **readsProblem** (runContract, which the runner bundles) accepts exactly {blank_fields: {field: n}} on an upsert's pre-check:
  - each field an API name (a letter, then letters, digits or _, up to 80 characters);
  - each n a whole number from 1 to 999,999,999 (the cap, from the cold review);
  - at most 800 fields;
  - nothing beside it.
  {blank_fields: {}} is accepted, meaning no field blanks.
- **Refusals:** anything else on an upsert is refused, naming it. Insert, update, multi and logic still report no reads.
- **readsView** returns null for an upsert. The page shows blank_fields through manifest.counts (6.pg2b). Without that guard, readsView would now take an upsert's accepted reads into its delete branch and read a knock_on_counts that isn't there (cold review).
- **The mcp description** says what an upsert reads.
- **Deploy:** mcp and switchboard-runner, in a follow-up after 266 is applied and test 17 passes, and after Alex confirms he isn't in client work. It must be live before data runs' W6c.

#### 17.29.4 For 6.pg2b: the module changes live in s48c

Data runs reports these as live. Each is marked **accept** where the runner, tool or page must take something it refuses or drops today, and **display** where the page only shows it.

1. **Refusal before step 1** ("nothing ran: the request has no manifest …" or "nothing ran: its manifest's <key or step N (code)> isn't the module's; run sb manifest again"). A pretend request may leave the manifest out, so the tool must not require one on a pretend request. Key order doesn't matter, but array order does.
   - **accept:** manifestProblems lets a pretend request have no manifest.
   - **display:** the stop's why.
2. **An undo's pc.file_of_rows is null.** accept: manifestProblems takes null.
3. **A delete pre-check's save_backup text** ("…, work out the undo date from the recycle bin's 15 days (Salesforce's fixed period, not read from the org), and send one sample record to Alfred."). display, through manifest.steps.
4. **The rehearsal sandbox's banner** for keep_test_records and for a logic run. display.
   - bannerLines' own sandbox sentences should take the module's words: "TEST records are created, changed and kept here for later, as the request asks. Nothing else changes." and the logic one.
5. **The people-name rule in every sample of Contact, Lead and person Account.**
   - Name fields are gone, and the first field is {name: "Id", now: <Id>, after: <Id>}. A new record's sample may have fewer fields, or none.
   - **accept:** the runner and switchboard_store_run_sample check only {records: 1 or 2}, so both already take it. The page draws `rec.fields ?? []`, so no fields renders an empty table.
   - **display:** with no fields the page should say so, not draw an empty table.
6. **A stop's why may carry Salesforce's scrubbed words**, e.g. "Salesforce refused (DUPLICATE_VALUE: … record with id: …)".
   - **accept:** the runner keeps only listed result keys, so a result's why is dropped. It reaches Alfred only in the helper's summary, capped at 300 characters, with Ids blanked by blankIds.
   - 6.pg2b decides whether the run row keeps why (capped and blanked) or the summary stays the one place.
7. **New refusals before step 1** for a logic re-run and a removal on a real org. accept as 1 (ok false, nothing ran); display the why.
8. **A crash in the module:** {ok: false, why: "the run hit an error in the module (<kind>); its words stay off the log"}.
   - **accept:** ok false with why and no checks. The runner takes ok false today, and why is dropped as in 6.
   - **display:** the why.
9. **A step stop past 10,000 cascade children** for one group of 200. accept as any step stop (a FAIL at a step); display.

So 6.pg2b must accept 1 (no manifest on a pretend request), 2 (file_of_rows null) and 6 to 8 (where a result's why is kept). 3, 4, 5 and 9 are display only; 5 and 9 need no new acceptance.

#### 17.29.5 Queued, tests, cold review

**Queued:** 266 for its dry run, action 0abf1caa-f4e7-428b-a6d2-f577141b0ddd. Not applied. Test 17 is queued with --test only after 266 is applied (s49b).

**Tests:** runContract 162, the runner 212, mcp 55, the full app 4179 passed (7 skipped), scripts 77.

**Cold review:** one round, by a fresh read-only agent. Nothing had to be fixed.
- The two bodies differ from 261 only as intended.
- Each smoke and test 17 expectation was traced against the live queue, issue, preview, consume and evidence bodies.
- **Taken:**
  - 17.29.3's readsView sentence corrected;
  - blank_fields counts capped at 999,999,999.
- **Noted, by design:**
  - a chat-sent base_manifest on a correction page isn't checked by the database (6.pg2b's tool does; the worst case is the module refusing the returned page);
  - manifest and rerun_manifest are free under every edit kind until 6.pg2b's check;
  - the queue doesn't refuse a base_manifest sent at queue time (harmless: no return reads it, and the first correction drops or replaces it);
  - {blank_fields: {}} is accepted.
- **Checked, not a risk:** a request on a correction page before 266 would lose its manifest on return. Live (get_sql_read) shows 0 requests on a correction page and 0 carrying a manifest.

#### 17.29.6 s49b: test 17 queued, mcp and the runner deployed (2026-12-01)

- 266 is applied: run d27cc545-4dcd-4928-bded-a90fdaf5429a, CONFORMANT.
- **Test 17 queued with --test:** action 5764617e-3602-4332-9790-b5819274826a. Its result isn't in yet. The deploy didn't wait for it: the test checks 266's functions, and the deployed code doesn't change them.
- **Deployed, holding db:deploy, with main in HEAD:** mcp v247 and switchboard-runner v37. Both are ACTIVE and answer (mcp 401 without OAuth, the runner's JSON 404 on an unknown route).
- **The live runner and an upsert's reads.** It is built from this worktree's runContract, so its tests are the evidence; no org was touched. core.test's s49 test keeps {blank_fields: {Phone: 2, Email: 1}} and {blank_fields: {}} on the run row. Its refusal cases refuse a count of 0, days_left beside blank_fields ("reads on an upsert has blank_fields only; leave out days_left") and a delete's keys. 212 of 212 pass.

#### 17.29.7 For 6.pg2b and 6.pg2c: data runs' s48d and s48g

s48d is checkpointed into switchboard's main and arrives in the installed copy at the next reinstall. s48g comes after it.

1. **No undelete, and no undo for a delete.** The module refuses both before step 1:
   - "an undelete isn't run by this module: a rare restore is done by Alex by hand in the Salesforce Recycle Bin; a delete still saves its full backup to his PC; nothing ran";
   - "a delete has no undo run: …; nothing ran".

   Pages stops offering them:
   - requestProblems refuses operation.kind undelete;
   - the undo page isn't offered or built for a delete (rerunRequest, the RunPage undo phase and "Undo: not offered" for a delete; undo stays for the other kinds);
   - ApprovePage drops a delete's undo line.
2. **Codes gone.**
   - check_in_bin, check_parents_exist and check_unique_unused: the step table drops them, and requestProblems refuses a request that lists one.
   - rehearse_undo on a delete: refused if listed. A delete's pre-check rehearsal is create_test, rehearse_operation, then delete_test (or keep_test).
   - rerunRequest and a correction's rerun drop rehearse_undo for a delete; simulation.js's DELETE_PRECHECK follows.
3. **No days_left in reads.** The helper refuses it.
   - readsProblem drops the undelete branch. A delete's reads stay {knock_on_counts, undo_until}.
   - RunPage drops run-reads-days-left and the sample's "days left in the recycle bin". The runner's comment at core.ts:967 changes with it.
   - A delete's undo_until keeps its name. It now means the date the recycle bin keeps the records until, for a restore by hand, so RunPage's words say that, not an undo deadline.
4. **Wording, through manifest.steps.** Pages draws these from the manifest and hard-codes none of them:
   - save_backup: "…, work out until when the recycle bin keeps them for a restore by hand (Salesforce's fixed 15 days, not read from the org), and send one sample record to Alfred." This replaces 17.29.4's item 3.
   - A delete's delete_test: "Delete any TEST record still live (for a filter, the 1 that doesn't match) and confirm none is; the rest stay in the sandbox's recycle bin until Salesforce empties it."
   - The problem box's "Undo: <mechanics>" line becomes "Restore: A rare restore is done by Alex by hand in the Salesforce Recycle Bin; a delete still saves its full backup to his PC." That line is pages' own, so 6.pg2b changes it for a delete.
   - A delete stopped part-way: "Nothing more runs; tap the tile so the thread checks the records already deleted, which only a restore by hand in the Recycle Bin brings back."
5. **Q4 is agreed (s48g).**
   - A row with page "precheck" and base_page "dataop" runs as a pre-check in that data operation's pre-check folder.
   - `sb manifest` adds rerun_manifest on a data operation and base_manifest on a correction. The module refuses a run if either differs.
   - Pages shows rerun_manifest's steps under "Run the pre-check and rehearsal again".
   - Pages refuses a data operation without rerun_manifest and a correction without base_manifest. This doesn't apply to a pretend request (17.29.4 item 1).
6. **6.pg2b's deploy checks gain s48g.** 17.28.4's checks 1 and 3 run for s48g as for s48c: its commit is on switchboard's main, and it is an ancestor of the installed copy's commit. Check 4's `sb manifest` must print rerun_manifest on a data-operation fixture and base_manifest on a correction fixture.

### 17.30 s50: 6.pg2b, the manifest, the module's step texts and what the run reads and writes (task 6.pg2b, 2026-12-01; built, not deployed)

#### 17.30.1 What was built

- **The manifest check** (runContract.js). manifestShapeProblems(m, r, key) is the share's refusal list, one sentence each, plus a key outside version 1, a pc key other than files and file_of_rows, and "production" in any string when no org is production.
  - manifestProblems(r) checks the request's manifest, and a data operation's rerun_manifest against rerunRequest(r) (rerunManifestProblems). It checks a correction's base_manifest against the request with its base_steps.
  - A pretend request may leave the manifest out. rerun_manifest is allowed on a data operation and on a correction (it keeps the data operation's for its return), and base_manifest only on a correction.
  - requestProblems runs it unless opts.manifest is false.
- **The step texts.** STEPS and PAGE_STEPS keep only group and org. KIND_STEP_TEXTS, stepText and every text helper are gone.
  - groupedSteps takes each step's text and heading from manifest.steps[i], with the groups in the order the steps reach them.
  - The pill comes from the code through orgWord. Without a valid manifest, text is null and the page shows the code only.
- **"What this run reads and writes"**: manifestView(r), in the share's order with the module's count words (manifestLines). RunPage shows it above "This run will:" on every page kind.
  - Without a valid manifest (a pretend request with none excepted), the page says "This request has no reads-and-writes section from the module, so it can't be approved here." and lists why. It offers no Approve, rerun or resend, and never shows an empty section.
- **"production" only from org_type.** targetWord and orgWord are used in:
  - the pill;
  - touches (a correction's banner and label);
  - afterApproveLines ("the sandbox pre-check", "Nothing in <alias> changes.");
  - approveLabel on undo and check;
  - RunPage's selected-by row ("Target sandbox:").
- **The module's order.** PRECHECK_ORDER is by kind; a delete's has no rehearse_undo (s48d).
  - rerunRequest builds from it and carries rerun_manifest as its manifest.
  - correctionCodes sorts a correction's reruns into that order.
  - requestProblems refuses a non-logic pre-check or correction out of order.
  - On the page, a data operation without a valid rerun_manifest isn't offered "Run the pre-check and rehearsal again", and the page says why. Its list is rerun_manifest's steps.
- **s48d.** check_in_bin, check_parents_exist and check_unique_unused are refused ("the module no longer runs …"), and so is rehearse_undo on a delete. A delete's undo line is data runs' "Restore: …" sentence (DELETE_RESTORE). knockOnLines leaves the data operation page, whose counts are the manifest's. selectedByText's file line uses manifest.pc.file_of_rows.
- **The tools.**
  - The queue tool refuses through requestProblems. When rerun_manifest is the problem, the refusal carries rerunRequest(r) as JSON.
  - The correction tool builds the request as 266 stores it: the rerun branch with base_steps from the row, or the wording branch keeping the row's page, and on a correction page its base_steps and base_manifest. It also builds the request it returns to.
  - It checks their manifests, the return's rerun_manifest included when it returns to a data operation. It refuses carrying each request as JSON, naming the fields to set.
- **mcp:** the queue description gives the order, the dropped codes and the manifest; the correct description gives the manifests and the refusal.
- **What 17.29.4 says to accept.**
  - Item 1 (no manifest on a pretend request) and item 2 (file_of_rows null): manifestShapeProblems takes both.
  - Items 6 to 8 (a result's why): the runner already takes ok false with no checks and drops why. The helper's summary (300 characters, Ids blanked) stays the one place it reaches Alfred; a runner test now pins this down. The runner's code is unchanged.
- **/run-sim.** Every scenario carries hand-written manifests (simManifest and withManifests in simSource), after data runs' two examples. Two scenarios are new: dataop-no-manifest, and dataop-update-expired-bad-rerun-manifest. DELETE_PRECHECK is in the module's order.
- **Left for 6.pg2c:** the undelete, a delete's undo page and days_left. The undelete pre-check scenarios now list dropped codes, which the tests accept until 6.pg2c removes them.

#### 17.30.2 Open links on requests without a manifest (get_sql_read, read-only)

Four links are neither used, voided nor rerun. Their pages lose Approve once 6.pg2b is deployed:
- 1ca93b13-8043-4f3e-af9a-87e8b19da484: dataop, sb3_walk-m2p, logic.
- 10c1e931-7959-440f-9f5d-bcd2a9a6854b: precheck, sb3_walk-m2p, logic.
- cfcb11b9-ce6a-42a9-b5be-e5faec82488f: precheck, sb3_pages-h6v, update.
- 00c66623-5701-4fec-b94f-5ff826320613: precheck, h6v-sim-b, update.

#### 17.30.3 The deploy checks (read-only): not passed, nothing deployed

- **s48c.**
  - Check 1: `--grep s48c` finds nothing, since data runs' commit messages don't carry step ids. The commit is 7e5a6ba ("sb manifest and run-time manifest check"), on main.
  - Check 2: sb/sb.mjs on main has the manifest command.
  - Check 3: 7e5a6ba is an ancestor of the installed da9ff5e.
  - Check 4: `sb manifest` (main and installed) on pages' pre-check fixtures (an update, and a delete in the module's order) prints manifests that pass manifestProblems. The data-operation fixtures stop at "the pre-check's backup.csv isn't on this PC", so a data operation's manifest can't be built here without a pre-check folder.
- **s48g.**
  - Check 1: on main as 3cdbc07 ("a data operation's rerun runs as a pre-check; sb manifest adds rerun_manifest and base_manifest").
  - Check 3 fails: the installed copy is da9ff5e, which has neither s48d (b85c0b1) nor s48g.
  - Check 4 isn't shown: it needs a data-operation or correction fixture, which needs a pre-check folder.
- **So nothing is deployed.** Deploy mcp and switchboard-runner once Alex has reinstalled Switchboard (version.json at 5d899d9 or later), check 3 passes for s48g, and check 4 shows rerun_manifest on a data operation (run against a pre-check folder that exists, e.g. a pretend run's).
- The four links above lose Approve at that deploy.

#### 17.30.4 Cold review (one round, a fresh read-only agent) and what was taken

It built manifests with the module's own requestManifest (an update, a delete with knock-on counts, an upsert with blank_fields and a file) and checked each against manifestShapeProblems; all pass. Both branches of 266 match the correction tool's stored request. Taken:
1. **The correction refusal now works with `sb manifest`.** It names request.json, the request as stored, with base_page, which the module reads, and base.json, the request it returns to. It asks for the one command `sb manifest request.json --base base.json`, which prints all the manifests.
2. **A pretend request may leave out each extra manifest on its own** (rerun_manifest, base_manifest), as the module drops each (17.29.7 item 5).
3. **"Production anywhere" leaves out the request's own names** (the object and fields) and pc.file_of_rows: an object called Production_Line__c on a sandbox run was refused. Still open for 6.pg2c's deploy check: the module's logic step texts say "production", so a logic run on a sandbox target would be refused. No logic run targets a sandbox today.
4. **The queue refusal for rerun_manifest** now says to run `sb manifest` on the data operation itself, which prints manifest and rerun_manifest since s48g. It no longer carries rerunRequest(r) as JSON: a plain pre-check isn't the module's rerun page. This departs from 17.28.3's "carries rerunRequest(r) as JSON".
5. **A closed undo's banner** is the target's, by org_type.
6. **The page's no-manifest box.**
   - It lists the sentences without the tool's fix for the thread and without "No link was issued.".
   - It reads "This request has no reads-and-writes section from the module.". "Nothing can be approved here until the thread corrects the request." shows only when the page would otherwise offer something.

Not taken:
- The delete page's "Nothing in production is touched." is true on a sandbox-only page, and stays.
- The undelete pre-check's two contradicting refusals go with the undelete in 6.pg2c.
- **Older than this change:** a delete's records correction may list count_children, check_blanked_links and check_blocking_links, which the module's correctionProblems would refuse. This is for the hub and data runs; it's recorded here.

#### 17.30.5 s50b: data runs' s48g in full (2026-12-01; built, not deployed, not checkpointed)

There's no deploy and no checkpoint: the web app deploys from main, so 6.pg2b's page waits for mcp and the runner, after s48g is installed.

- **A. The rerun's steps are rerun_manifest's.**
  - rerunRequest(r) is now {…r without its manifests, page precheck, steps: rerun_manifest.steps' codes, manifest: rerun_manifest}. It is null when there is no rerun_manifest, and the rerun isn't offered then.
  - What's left of pages' own list is precheckCodes(r), the module's order (PRECHECK_ORDER). It only feeds the made-up manifests of /run-sim and the tests, as `sb manifest` would build them.
  - rerunManifestProblems checks rerun_manifest's shape against that rerun. Its codes go through the pre-check page's step rules (order, a delete's codes, no rehearse_undo on a delete, no dropped codes), each sentence prefixed "rerun_manifest:".
  - The page lists rerun_manifest's steps under "Run the pre-check and rehearsal again".
- **B. The module's refusals before step 1.**
  - moduleRefusal(reason) recognises them: "nothing ran: …" in any field's words, and "the data operation has already written: …; nothing ran".
  - A used run's reason gets the line "Nothing ran: the module refused this run before its first step." For a run after the write the line is: "Nothing ran: the data operation has already written, so "Run the pre-check and rehearsal again" is never offered for it; a rerun would replace the backup its undo puts back from."
  - An expired page offers no rerun once the data operation has written: its outcome is there, or its run's summary says so.
  - **Gap:** liveSource.js:94-103 drops a finished rerun's run (it keeps only a pending one). So a rerun's own refusal can't show on the page until liveSource passes it on. liveSource.js and its test weren't in this step's scope.
- **C. Data runs' three questions.**
  - **a) Do data operation rows carry the rehearsal sandbox? No.**
    - Live: 0 of 23 data operation rows have an org with role rehearsal; 34 of 34 pre-checks do.
    - The queue compares only the target org with the pre-check's (263_already_gone.sql:719-724), so it lets one through, and pages' requestProblems puts no role rule on a data operation.
    - Now rerunManifestProblems requires the rehearsal sandbox on a data operation (not on a pretend one without rerun_manifest). The queue tool reads the pre-check and refuses another alias.
    - touches() counts only the target on a data operation, undo or check page, so the named sandbox adds no banner and no "and SANDBOX" to Approve.
    - The page's Org row and the client line name it as "(sandbox rehearsal)".
  - **b) Does rerun_manifest go back onto the data operation when a correction returns? Yes, with no migration.**
    - 266 lets a correction change rerun_manifest (c_words, 266_manifest_words.sql:56-57).
    - The rerun branch stores the call's request less c_set, so rerun_manifest stays (266:440).
    - The wording branch strips only base_manifest (266:423).
    - switchboard_record_run_evidence keeps every key but base_steps, base_phases and base_manifest when it returns (266:633-661).
    - The correction tool requires rerun_manifest on a correction that returns to a data operation (it checks the returned request), and now refuses one on a correction that returns to any other page.
  - **c) Can a failed rerun leave the old evidence behind a write? No, with no migration.**
    - Evidence is switchboard_run_requests.evidence. Only switchboard_record_run_evidence writes it. A run that didn't pass records nothing (266:529-532); a rehearsal stop records only the production checks that passed and voids the rehearsal (266:523-550, 603-610).
    - The expired-checks rerun is refused unless the checks have expired (263_already_gone.sql:1041), and a write is refused while they are expired (263:866).
    - So after a rerun that fails past save_backup, either nothing was recorded and the old evidence stays expired, or the rehearsal is void. Either way no write is approved until a whole rerun passes, and that brings a new backup with it.
    - A correction voids its rerun checks when it is made (266:446-447), before its reruns start.
    - Voiding everything when a rerun starts would add nothing. It would also lose the "Still valid" times.
- **D.** Neither b nor c needs a migration, so no `_pending_` file was made.
- **The scenarios:** every data operation now carries the rehearsal sandbox. The dataop-undelete scenario's rerun_manifest lists dropped codes until 6.pg2c.
- **Cold review (one round, a fresh read-only agent).** It confirmed a, b and c against the SQL. Taken:
  1. **The 23 old data operations can't be corrected into having a rehearsal sandbox:** 266 lets only an edit that reruns the rehearsal add an org (266:255-270).
     - The correction tool now says so in one sentence: name it with such an edit, or queue the data operation again naming it, from the same pre-check.
     - A migration letting a wording edit add the one rehearsal org would also work. It isn't drafted; it's for the hub to choose.
  2. **A shortened rerun_manifest, in order but not whole, is refused.** It is checked against precheckCodes, the module's list for update, insert, upsert, multi and delete, and never used to build the steps.
  3. **The correction tool checks the pre-check's rehearsal alias**, as the queue tool does.
  4. **moduleRefusal finds "nothing ran" anywhere in the helper's summary.** That summary is "sf_run <id>: failed: <why>", cut at 160 characters. Its line now reads "the run was refused", since a helper refusal can say nothing ran too.

  Not taken: the Org row's "(sandbox rehearsal)" label on a data operation. It is accurate.

### 17.31 s51: 6.pg2c, the restores removed, and the deploy of 6.pg2b and 6.pg2c (task 6.pg2c, 2026-12-01)

#### 17.31.1 What was built

- **The undelete is gone.**
  - OPERATIONS loses it, and so do UNDELETE_PRECHECK_STEPS and every undelete branch (whatChanges, precheckCodes, the order rule, requestProblems' step rules).
  - requestProblems refuses one with NO_UNDELETE: "An undelete is no longer offered: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC. No link was issued." It says no "Add operation.kind" beside it.
- **A delete has no undo page.** requestProblems refuses one with NO_DELETE_UNDO: "A delete has no undo run: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC. No link was issued."
  - undoHasDeadline, undoClosedReason and the undo deadline go. No undo has a deadline now, and undo_of.deadline is refused on any undo.
- **A stored undelete or delete undo.** retiredKind and notOfferedReason give "No longer offered: the module refuses this kind of run. Nothing runs."
  - The page shows that in a "Not offered" box, and "Undo: not offered." in the status line. Its banner is the target's "Nothing changes: this kind of run is no longer offered."
  - It draws no buttons, steps or "After you approve".
  - The box keeps the test id run-undo-closed, and the scenario keeps the name undo-closed. src/switchboard/runs/allows.test.jsx uses both and isn't in this step's scope; the plan guard refused an edit to it.
- **H1.** A delete's undo is level backup_only, and requestProblems refuses another level on a pre-check, data operation or correction. Its line is data runs' "Restore: …" sentence, and a data operation delete no longer needs undo.deadline.
- **No days_left.**
  - readsProblem takes reads only from a delete's or an upsert's pre-check; READS_KEYS and readsView drop days_left.
  - daysLeftLine and the page's "Recycle bin" row go, and so does the undelete sample's "Deleted by … days left" line.
  - A delete's reads.undo_until reads "The recycle bin keeps them until <date>, for a restore by hand."
- **liveSource** passes a finished or never-started rerun as load().rerun_run, and never as the link's run.
  - The page shows "The pre-check and rehearsal, run again: <how it ended>", with its reason and the module's refusal line when it didn't pass.
  - "Already written" there means no rerun is offered (17.30.5 B closed).
- **Scenarios.** These are gone: dataop-undelete, precheck-undelete, pretend-precheck-undelete, pretend-undo-undelete and undo-delete. undo-closed is now a delete's undo queued before the restores went. dataop-delete's undo is backup_only.
- **mcp:** "THE RESTORES ARE GONE", quoting both refusals and the backup_only undo, replaces the undelete and delete-undo sentences. The reads sentence has no days_left, and undo_until reads "for a restore by hand".
- **The runner:** only its comment changes. Its tests now refuse an undelete's reads.
- **ApprovePage:** no change. It names no restore; its "Undo: reverse batch" line is an sf_datawrite batch undo (17.28.1, "What doesn't change").
- **The database** keeps its undelete branches, which the tools no longer reach (17.28.1 item 8).

#### 17.31.2 The deploy checks (read-only), all passed

- **s48c:** 7e5a6ba is on main and in the installed copy (version.json 5d899d9, installed 2026-12-02 03:15Z).
- **s48d:** b85c0b1 is installed.
- **s48g:** 3cdbc07 is on main and installed.
- **Check 4,** with the installed `sb manifest`, run from the scratchpad: it touches no org and writes nothing in the repo.
  - **Pre-checks** (an update, and a delete in the module's order): manifest, and manifestProblems none.
  - **A data operation (update)** naming the one pre-check folder on this PC (request 4320df7b, cd_bulk_proof-b7p, the actblue sandbox, insert): {manifest, rerun_manifest}, and manifestProblems none, the rerun's step rules and whole-pre-check check included.
  - **A correction returning to it, with `--base`:** {manifest, base_manifest, rerun_manifest}, and manifestProblems none.
  - **An insert data operation** stops at "git would track …contacts.csv". The module wants the file of rows under a git exclude. It doesn't affect the shape.
- **Open links on requests without a manifest:** the same 4 as 17.30.2. They lose Approve at this deploy.

#### 17.31.3 Cold review, and the deploy

- **Cold review** (one round, a fresh read-only agent): nothing blocks. Taken:
  - a delete data operation with no undo.level gets the backup_only fix, not the generic one;
  - a retired kind is refused alone, with no step or deadline fixes that couldn't help;
  - the rerun-end box shows only for a FAIL or a failed run;
  - the stored-undelete page test checks the box's words.
- **Deployed 2026-12-01, holding db:deploy (then released), with main in HEAD:** mcp v248 and switchboard-runner v38. Both are ACTIVE and answer.
  - These carry 6.pg2b and 6.pg2c's tool and runner rules: the manifests, the module's order, the rehearsal sandbox, and the restores refused.
- **The page isn't live yet.** RunPage, liveSource and runContract's page code reach Alex's browser only when the web app deploys from main, at the checkpoint, which comes after this as its own link.
  - Until then the live page is the old one. It has no reads-and-writes section, and it draws steps in pages' own words.
  - The tools refuse any new request without the module's manifests, or of a retired kind.

#### 17.31.4 s51b: no anonymous Apex; a delete's correction lists; the screen walk (2026-12-01)

- **No anonymous Apex** (the hub's rule; data runs' s48e disabled these paths in the module). NO_ANONYMOUS_APEX in switchboard.ts reads: "No tool runs anonymous Apex (salesforce-workflow 2026-12-01a); use v2's bulk path or a logic run."
  - queue_switchboard_sf_dataop refuses with it, whatever the arguments, before anything is read, queued or linked.
  - queue_switchboard_sf_datawrite refuses write.kind batch and undo first, and checks again on the payload as checked. Its bulk write is queued as before.
  - The zod schemas keep batch and undo, so those reach the handler and get the sentence.
  - The mcp descriptions say so. C2 still retires both tools.
  - Read-only check: no sf_dataop, and no batch or undo sf_datawrite, is still open (get_sql_read, 0 rows). So issue_switchboard_link has nothing old to re-link. A later C2 step can refuse those kinds there too.
- **A delete's correction lists** (rerunSteps/correctionCodes, deleteCodes).
  - **Before:** records gave count_listed, count_filter, save_backup, without the three knock-on counts, which requestProblems accepted all the same. records_filter added the rehearsal, with delete_test even when the request kept its TEST records.
  - **Now, as data runs' correction.mjs plus s48f2:**
    - records: count_listed (a list) or count_filter (a filter), save_backup, count_children, check_blanked_links, check_blocking_links.
    - records_filter: count_filter, save_backup, count_children, check_blanked_links, check_blocking_links, create_test, rehearse_operation, delete_test (keep_test when it keeps its TEST records). No rehearse_undo.
    - wording: no run.
  - Both counts are listed only when the request isn't known. Other kinds are unchanged.
  - **For data runs:** a field edit on a delete still lists login_can_change, as the module does. A delete's correction refuses login_can_change ("a delete's pre-check checks login_can_delete"), so a delete field correction runs nowhere. That was true before this step. Either the module maps it to login_can_delete, or a field edit on a delete is refused as never applying.
- **Deployed:** mcp v249, holding db:deploy (then released). The runner wasn't redeployed: it imports nothing these changes reach (core.ts:8).
- **Cold review** (one round, a fresh read-only agent): nothing blocks.
  - Taken:
    - the field edit's login_can_delete mapping was undone, to keep to the module's list;
    - the open sf_dataop and Apex sf_datawrite actions were checked (none);
    - two test comments corrected.
  - Noted:
    - pages accepts less than the module (a filter delete's records correction may not list count_listed);
    - zod answers first when sf_dataop's arguments are missing.

#### 17.31.5 s51c: a field edit on a delete is refused (data runs' decision, s48h)

- **The decision.** A delete changes no fields, so a field edit has nothing to correct. Mapping login_can_change to login_can_delete would make a correction that changes nothing look as if it checked something. Data runs' s48h makes the module refuse it too.
- **Pages.** requestProblems refuses a request whose changed.edit_kind is field on a delete, with NO_DELETE_FIELD_EDIT alone: "A field edit doesn't apply to a delete: a delete changes no fields, so there is nothing to correct. No link was issued."
  - It is an early return, like the retired kinds', so no step fix comes beside it.
  - correct_switchboard_run_request therefore refuses it before anything is stored.
  - Other kinds' field edits, and a delete's other edit kinds, are unchanged.
- **Tests:** in runContract and in the correction tool, an update's field edit still reaches the database.
- **Cold review** (one round, a fresh read-only agent): nothing blocks.
  - Taken: a stale comment in runContract.
  - Noted: switchboard-runs.ts:202's refusal for an old data operation with no rehearsal sandbox still names "field" among the edits that rerun the rehearsal. It never shows for a delete, and that file was outside s51c's scope. It goes in the next step that touches that file.
- **Deployed 2026-12-01, holding db:deploy (then released):** mcp v250 and switchboard-runner v39. Both are ACTIVE and answer.

#### 17.31.6 s52: Alex's walk of /run-sim, and what it found (2026-12-01)

- **Walked on the dev server:** dataop-update, dataop-delete, precheck-delete, dataop-update-expired, dataop-update-expired-bad-rerun-manifest, dataop-no-manifest and undo-closed. Everything 6.pg2 set out to show passed:
  - the reads-and-writes section and its counts;
  - the "Restore:" line;
  - a delete pre-check's order, with no rehearse_undo;
  - the rerun list;
  - the bad-rerun_manifest and no-manifest boxes, with no Approve;
  - the "No longer offered" box.
- **Fixed from the walk:**
  1. **The live page:** on a delete (pre-check, correction or data operation), the cannot-undo list is headed "A restore by hand can't put back:", since a delete has no undo run (s48d). The items stay, and other kinds keep "The undo can't put back:".
  2. **/run-sim fixtures only** (a real page takes the module's words):
     - dataop-delete's made-up step texts are a delete's. write deletes to the recycle bin with the cascade children; read_back reads "Confirm each record is in the recycle bin, and recount the children deleted with them that step 1 found."
     - Its writes entry is "deletes Gift__c records to the recycle bin", and its side effects are a delete's.
     - precheck-delete's sandbox writes entry is "creates TEST Gift__c records and deletes them to the recycle bin".
  3. **A retired page** (a stored undelete or delete undo) shows the headline "NO LONGER OFFERED" in place of its stored one (e.g. "UNDO … RESTORES UP TO 8 LIVE GIFTS … FROM THE RECYCLE BIN"), and has no "Undoes" row. Its stored request is unchanged.
- **Cold review** (one round, a fresh read-only agent): nothing blocks.
  - Taken: the read_back words say "that step 1 found", so dataop-delete's fixture step 1 now also counts what points at the records, and its login step says delete.
  - Noted, correct as it is: delete-test-data's fixture writes entry now says it deletes to the recycle bin.

#### 17.31.7 s54: the rerun row carries rerun_manifest (data runs' s53 find; built, not deployed)

- **The bug.**
  - The module runs a data operation's rerun as a row with page "precheck" and base_page "dataop" (correction.mjs isRerun), and checks that row's own manifest in rerun_manifest (sfrun.mjs ownField). It reads a row as row.request plus the row's own columns (org.mjs:91-106).
  - Pages' rerunRequest put the rerun's manifest in manifest and dropped rerun_manifest.
  - Worse: nothing built the rerun row at all. The runner's pickup (switchboard-runner/core.ts:776-789) hands the helper the stored data operation row (page "dataop") for the rerun action too. The module reads that as the data operation, so a real "Run the pre-check and rehearsal again" can't run as a rerun today.
  - Agreed with data runs: pages changes, and the module keeps its rule.
- **Built (runContract.js):**
  - isRerunRow.
  - rerunRequest returns the module's rerun row: {…r, page precheck, base_page dataop, steps from rerun_manifest}, with rerun_manifest kept and manifest the data operation's own.
  - goodManifest, and so the steps' words, the section and selectedByText's file path, reads a rerun row's manifest from rerun_manifest.
  - ownManifestProblems checks a rerun row on its rerun_manifest. With none it refuses in the module's words: "Add rerun_manifest: the request has no rerun_manifest (request.rerun_manifest, from sb manifest). No link was issued."
  - rerunRunRow(row) is the row for the runner to hand the helper on a data operation's rerun: page precheck at both levels, base_page dataop, steps from rerun_manifest, manifest and rerun_manifest as stored. With no rerun_manifest it still goes as a rerun row, never as the write, for the module to refuse. Any other row is returned as it is.
- **Each place the row is built or passed on:**
  - **rerunRequest:** changed.
  - **The page's rerun button:** sends only token, fingerprint and desktop (liveSource, switchboard-run-pages /rerun). No change.
  - **The queue and correct tools** never build a rerun row; rerunManifestProblems is unchanged in effect. No change.
  - **The runner's pickup needs the change**, and core.ts wasn't in this step's scope. In sfRunPickup: `const run = action.action_id === link.rerun_action_id ? rerunRunRow(request) : request;` then hand `request: run`, importing rerunRunRow from runContract (core.ts:8 already imports from it). rerun_action_id is in RUN_LINK_COLUMNS (index.ts:147), and sfRunKind already takes the action as a pre-check (core.ts:1034). Plus a runner test: a rerun action gets the rerun row, and the Approve gets the stored row.
- **The database keeps rerun_manifest** (get_sql_read on the live bodies):
  - the queue stores the request less id, version, corrected_at, evidence and simulation;
  - issue, consume and preview strip no request key;
  - record_run_evidence strips only manifest and the base_* keys, and only when a correction returns;
  - correct has it in c_words.
  - No migration.
- **Cold review** (one round, a fresh read-only agent): it ran the row through the module itself (runnerRow, rerunRunRow, requestOf, rerunProblems, a pretend run). rerunProblems gave [], the pretend rerun passed, and a tampered rerun_manifest was refused before step 1.
  - Taken: selectedByText reads the row's own manifest; a test for the no-rerun_manifest branch.
  - The open point is the core.ts wiring above.
- **Not deployed.** Without the runner's wiring the deploy changes nothing live, so mcp and switchboard-runner deploy once, with it.
- **s54b, the runner's wiring.** sfRunPickup (switchboard-runner/core.ts) hands `action.action_id === link.rerun_action_id ? rerunRunRow(request) : request`, importing rerunRunRow from runContract.
  - A data operation's rerun reaches the module as page precheck with base_page dataop, rerun_manifest and manifest as stored, and steps from rerun_manifest. Any other action gets the stored row.
  - Runner test:
    - the rerun action gets the rerun row;
    - the data operation's own action gets the stored row;
    - a rerun with no rerun_manifest still goes as a rerun row, never as the write;
    - a correction's Approve (page correction, also rerun_action_id) keeps its stored row.
  - **Cold review** (one round, a fresh read-only agent): nothing blocks.
    - The write's action_id and rerun_action_id are never the same id (263:1153-1155, 1349-1350).
    - /result re-reads the stored row (core.ts:1137-1139), and nothing compares the handed row with it.
    - The change also closes a gap: a rerun picked up late used to get the data operation row, which the module would have run as the write.
    - Its point about an undo page's rerun doesn't apply. An undo never expires, on the page (pageExpired) or in consume (263:866), so it never offers or accepts a rerun.
  - **Deployed 2026-12-01, holding db:deploy (then released):** mcp v251 and switchboard-runner v40. Both are ACTIVE and answer.

### 17.32 s55: 267, the code review's org from the target's org_type (the hub, from data runs; 2026-12-02)

A logic run on a sandbox target (data runs' W6f, a logic walk on the actblue sandbox) showed its code review as production evidence. 267 fixes that, and has to be live before W6f. Data runs fixes its own copy (precheck.mjs:394).

#### 17.32.1 What s55 found (read only)

- **Where the label comes from now: only two places, both one literal.** On 2026-12-02 the live bodies were their last migrations' text exactly:
  - switchboard_queue_run_request = 263's (prosrc md5 2a867195). At 263:314 a logic data operation's code_review entry is written with `'org', 'production'`.
  - switchboard_correct_run_request = 266's (md5 4091b2c2). At 266:156 a data operation's code correction writes its new code_review entry the same way.
- **switchboard_record_run_evidence** writes each check's org from the run's result (the module's own word) and takes only production or sandbox. 267 doesn't change it.
- **No code reads a code_review entry's org.**
  - The runner's SF_RUN_ORGS (core.ts:899) takes production or sandbox from the module's checks.
  - runContract's STEPS orgs are code words that orgWord maps by org_type, as the run page does (6.pg2b).
  - So no change in runContract, the runner or mcp.
- **No stored entry needs repair:** all 6 code_review entries in switchboard_run_requests were on production targets (get_sql_read).

#### 17.32.2 267 (numbered by claims.cmd number-migration; queued for its dry run, not applied)

- **Both functions are restated** from their live text, 263's and 266's. The only change is the code_review entry's org:
  - `'sandbox'` when the first object in request.orgs with role target has org_type sandbox, the org runContract's targetWord reads;
  - `'production'` otherwise, a request with no target included, as on the run page.
  - In each function the label is read from p_request, the request as queued or as corrected. A correction can't change the orgs: they are outside c_words and c_run, and 252's rule only lets a rehearsal org be added.
- **Grants restated:** revoke from public and anon, execute to authenticated. Each function gets one "267:" comment sentence, added once.
- **The smoke block (undone),** for a sandbox target and a production target: the queued data operation's code_review entry, and the new one a code correction writes, say the target's word. Then conformance.
- **s55 stopped at the plan guard.** Restating 263's queue touches switchboard_run_samples (it moves the pre-check's sample to the data operation), and the scope's SQL list didn't name that table. s55b ran with it in scope.

#### 17.32.3 Test 18 (supabase/tests/sb3_pages-h6v/18_org_type_label_test.sql; queued only after 267 is applied)

For each target (sandbox, production), one pre-check with the rehearsal sandbox. The test checks:
- the data operation's code_review label, with the target listed first and listed after the rehearsal (the label is the target's, by role);
- that each entry keeps its own org (rehearsal and tests sandbox, beside a production code review);
- the code correction's new label, with the old entry voided;
- that every code_review entry made says production or sandbox;
- the comments, the grants (anon none) and conformance.

Everything is undone; the result comes back through set_config.

#### 17.32.4 Cold review (one round, a fresh read-only agent, before queueing)

Nothing blocking. It diffed both bodies against 263 and 266 (one hunk each), traced every refusal the smoke block and test 18 could hit, and confirmed the expected counts (8 and 6).
- **Taken:**
  - the first data operation is queued with the target listed first and the rehearsal after, so a label taken from the first or the last org fails a check;
  - the label reads the first target, as targetWord does, rather than any target.
- **Noted in the header:** with no target the label is production, as on the run page.
- **Later, not this step:** the queue compares a data operation's target with its pre-check's by alias only (263:717-725), so a data operation could re-type a production target as a sandbox under the same alias. Its code review would then say sandbox beside production checks. Comparing {alias, org_type} would close it; the tool's runContract probably refuses it first (not traced).

#### 17.32.5 Applied (s55c, 2026-12-02)

- **267 applied:** run 6a1fbe10-16e3-482f-b170-23283c1b48fb, CONFORMANT.
- **Live bodies are 267's exactly** (get_sql_read, prosrc md5), and both comments carry the "267:" sentence:
  - switchboard_queue_run_request 8620d2d5e736e134ec22aaabe1632851;
  - switchboard_correct_run_request c6f7c9a9747b5959e3b2a75b8c08778d.
- **Test 18 queued with --test:** action 7908039e-095c-4e7c-b129-aacc77906a2e. Its result is not in yet.


