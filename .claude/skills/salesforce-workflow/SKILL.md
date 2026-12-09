---
name: "salesforce-workflow"
description: "Runs Salesforce client work (Team IMPACT, ActBlue, any client org) through Switchboard, from a claude.ai chat that drives the CLI. Use for ANY Salesforce change, however small - a query filter, deleting classes, a new field, a flow - and whenever Alex mentions a sandbox, a deploy, production, a scheduled job, or a client's Salesforce repo. Use it alongside cli-workflow, which still governs run tags, prompts, reports and the step format."
---

# Salesforce workflow (with Switchboard)

Skill version: 2026-12-08a (a stop before the write is resent on a resend link, issue_switchboard_run_link with resend true, where Alex types the fresh count; contract revision 19)

Client work is real work on someone else's system. Alex cares most about the
**code changes**: he must always be able to say exactly what changed, and nothing
reaches production that he has not seen and run himself.

This skill sits on top of **cli-workflow**. Run tags, the Window line, the scope
block, Send links, the copy-box rule, the step format, the report format and the
one-prompt-at-a-time rules all come from there, and so do the prompt and report
rules for data runs ("Salesforce data runs"). This skill adds what is different
for a Salesforce client repo.

## The hard rules

1. **Claude never touches production.** No deploy, no test run, no data, no
   scheduling. Production steps are Alex's, in his own terminal or in Setup, from
   steps this chat writes. The guard refuses anything aimed at production anyway.
   **Production data changes only by Alex's own action:** his approval of a
   data operation or undo link on its Alfred run page (see "Data operations"),
   or a HAND-RUN APEX step he runs himself (rule 2). No Claude session, chat or
   CLI, ever starts a production run.
2. **Claude never runs anonymous Apex, never writes records, and never schedules
   or aborts a job.** Claude reads records only through Switchboard reads by link
   (see "Salesforce reads"), never through a CLI. Scheduling is always a step for
   Alex (see "Scheduled jobs"). Read-only diagnosis Apex that Alex runs is allowed
   (see "Diagnosis scripts").
   **No tool ever runs anonymous Apex, in any org:** not Switchboard, Alfred, a
   runner, Claude or the CLI. Runners write only by a bulk data operation or a
   named, reviewed, deployed class, called through the class's own invocable
   entry points (to count, to start its batch), never by an anonymous Apex line
   (D5).
   **When a fix truly needs Apex that writes**, Claude writes the code and Alex
   reviews it and runs it himself in the Developer Console's Execute Anonymous
   window, sandbox first. The step is marked **HAND-RUN APEX**, names the org and
   exactly what the code writes, and the exact code is saved in the fix's repo
   record (`data-ops/<thread code>/run.apex`, one file per run) before it runs.
   Treat it as the rare, careful exception it is: prefer a run by link whenever
   one can do the job.
3. **One fix, one project code, one worktree, one branch.** Even two tiny fixes
   with no overlap get two worktrees, so each can be reviewed, deployed and rolled
   back on its own.
4. **Nothing is deployed until Alex has reviewed the change list.** The CLI makes
   the change and stops. The report carries the real change list (attached by
   clip, not written by Claude). Claude checks it against the expectations, then
   Alex checks the same thing in VS Code's Source Control panel. Only then does the
   deploy prompt go out. The one exception is the test-only loop (Stage 6): once
   the main change has passed this gate, rounds that change only test classes
   deploy without it, and the gate comes back for any non-test file and for the
   final change list before production.
5. **main matches production.** A fix's pull request is merged only after its
   production deploy has succeeded.
6. **Never commit, push or merge from the CLI.** Alex runs gitcom, gitpush and the
   pull-request merge (git by link, or his terminal as the fallback).
7. **No hand edits and no hand comparisons, ever.** Alex never edits a CSV,
   creates a record in the UI or compares two outputs by eye. A plan file says what
   should happen, a runner does it, and the runner's own table says PASS or FAIL.
   When a step would need a hand edit or a comparison, the plan or the tool is
   missing something: stop and fix that instead.

## Locations in client work

The client repo has no "MAIN" in the alfred-v5 sense, so name every location by
its folder:

- "<client> main VS Code window" (the client repo's main folder, for example
  `C:\Users\Alex\projects\team-impact`): every piece of main-folder work runs here,
  the CLI included. Alex opens it with a terminal step whose copy box is
  `Set-Location "<absolute repo path>"; code .`, then runs `claude` in that
  window's terminal. **Never a standalone terminal for the CLI.** Main-folder
  terminal steps say "<client> main VS Code window terminal".
- "<code> worktree terminal", "<code> worktree VS Code window", "<code> worktree CLI"
- **A Setup page** is opened by a terminal step, never "Chrome, production Setup":
  `sf org open --target-org <alias> --path <setup path>`, for example
  `--path /lightning/setup/ScheduledJobs/home`. The alias says which org, and the
  sign-in comes with it.

Every terminal step that must run in a particular folder starts its copy box with
`Set-Location "<absolute path>";` (cli-workflow's step format).

**Switchboard's commands** live in `%LOCALAPPDATA%\Switchboard\bin`, which is on
the user PATH: `sb`, `gitnewtree`, `gitcom`, `gitsync`, `gitpush`, `claims.cmd`
and `clip.cmd`. In PowerShell, plain `clip` is Windows' clipboard tool, so always
write `clip.cmd` and `claims.cmd` in full. Switchboard is not an npm package.

**After anything is installed** (sf, gh, Switchboard), a terminal opened earlier
cannot see it, and "not recognized" means exactly that. Put this at the start of
the next command's copy box (and if it still fails, restart VS Code):

```
$env:Path = [Environment]::GetEnvironmentVariable('Path','User') + ';' + [Environment]::GetEnvironmentVariable('Path','Machine');
```

## Stage 0: is the client set up?

Once per client, not per fix. Check before the first fix, as a pass or fail list.
**Two checks decide it; either one failing is a fail**, and nothing else starts:

- **A private GitHub remote:** `git remote -v` in the client repo's main folder
  names a GitHub repo, and that repo is private. **With no remote**, Alex creates
  the private repo and pushes main (`gh repo create <name> --private --source . --push`)
  before the diagnosis starts.
- **Finish mode `pr`** for the repo in Switchboard
  (`sb repo show "<absolute repo path>"`), so a fix reaches main only by a pull request merged after its
  production deploy.

The rest of the list:

- **Registered with Switchboard:** Alex runs `sb org show --client <client>`. If
  nothing is listed, setup is `sb client start <client> --adopt <folder>` (or
  `--repo <url>`), which Alex runs; it asks the setup questions. Claude writes the
  answers out for him in advance, each with a one-line reason.
- **No Salesforce MCP in the repo:** no `.mcp.json` naming an org, and no
  `mcp__salesforce-*` permissions or `enabledMcpjsonServers` in a tracked
  `.claude/settings*.json`. The guard and `--adopt` refuse the folder otherwise.
- **Permissions kept read-only:** a tracked `.claude/settings.local.json` should
  allow only read-only commands. Standing permissions for `sf project deploy`,
  `sf apex run`, `git commit` or anything naming the production alias are removed.
- **Worktrees excluded:** the repo's `.git\info\exclude` holds `.claude/worktrees/`
  when the repo keeps its own `.claude/` folder.
- **gh installed and signed in** when the repo's finish mode is `pr`.
- `sb org verify <sandbox alias>` says ok for both the org ID and isSandbox.
- **A claims file exists** (`sb client start` creates it; for an older client,
  Alex runs `claims.cmd init` in the client repo's main folder).
- **Production login (Alex only):** Alex runs
  `sf org login web --alias <production alias> --instance-url https://login.salesforce.com`
  if needed, then `sf org display --target-org <production alias>` and confirms
  the instance URL has no `--` and no `.sandbox`, and the org ID is not the
  sandbox's. Feedback is pass or fail, never the output: it shows a token.

## Stage 1: is the sandbox fresh enough?

Ask before every fix, and decide with Alex:

1. **Last refresh date:** the Sandboxes page, opened with
   `sf org open --target-org <production alias> --path /lightning/setup/DataManagementCreateTestInstance/home`,
   then the sandbox's "Last Refresh" date.
2. **Has production changed since?** Anyone else deploying or configuring.
3. **Who else uses it?** The sandbox page's "Last Refresh By" and the client's
   team. A refresh wipes everyone's unfinished work in that sandbox.

Recommend a refresh when it is older than about a month, or when production code
or configuration that the fix touches has changed since. A refresh:

- needs Alex to confirm nobody has work in progress there, and that he is in the
  sandbox's Sandbox Access group (or he locks himself out);
- gives the sandbox a **new org ID**: afterwards `sf org logout` the old alias,
  log in again, and run `sb org verify`. If the org ID no longer matches the
  Switchboard entry, stop and ask in the Switchboard thread how to update it;
- is followed by a retrieve into the client repo's main folder and a review:
  `Set-Location "<absolute repo path>"; sf project retrieve start --source-dir force-app --target-org <alias>`
  (the <client> main VS Code window terminal), then
  the change list **for code first** (classes, triggers, lwc, aura, pages,
  components), then everything else. Code that changed means production and the
  repo disagree: stop and look before committing. Admin-only changes (reports,
  settings, sites) are committed as "Refresh from <sandbox>", by a gitcom link.

**Git steps follow cli-workflow's "Git by link"** throughout this skill: gitcom,
gitsync, gitnewtree and gitpush go to Alex as a `queue_switchboard_git` link, one
per reply, and the reply ends there. The terminal command is the fallback, given
as a step in the step format.

Use `git --no-pager -c core.safecrlf=false diff --stat` for the change list, so
line-ending warnings and the pager do not get in the way.

## Stage 2: start the fix

A fix normally comes from a diagnosis thread (sf-diagnose), which stays the hub:
it starts in its own new thread, from the kickoff text that thread wrote (problem
numbers, definition, approval record, Drive path, and any fix it depends on).
**One thread per project code, always.** **One fix is what ships and rolls back
together**; a fix with ordered parts (code deployed and verified, then a data
update) runs them as stages in this one thread.

**A fix that depends on another starts with a gate check**: its first prompt is
read-only and confirms the prerequisite fix is in production (main's history, its
PLAN.md marked deployed, the component's metadata in production). If not, stop.

In this order:

1. **Project code and chat name**, for example `ti_job_filter-x4k`, chat
   "Not done ti_job_filter-x4k Job filter".
2. **In Alfred**: the fix is an intention under the client engagement's one
   Project (the diagnosis created it). With no diagnosis thread (a small, known
   change), create the Project as cli-workflow's "Starting a new project" says.
3. **Register the project** (Alex, <client> main VS Code window terminal):
   `Set-Location "<absolute repo path>"; sb project add <code> --client <client> --repo "<absolute repo path>" --tests <TestClass>`
   so its tile and Send link work and `sb test` knows its test classes.
4. **Worktree**: `gitnewtree <code>` by link, with `repo` set to the client repo's
   absolute path. It branches from origin/main; main must be committed and pushed.
5. **The read-only plan prompt** (Stage 3), in the new worktree's window.

## Stage 3: the plan prompt finds the exact change

The first prompt is read-only and makes the expectations possible. It must:

- find every file the fix touches and report, for each: the path, the exact
  current lines involved (quoted), and their line numbers;
- for a class with tests: the test class, its current methods, and the class's
  current coverage if it can be read from the repo (otherwise say so);
- for a deletion: everything that references the classes (other classes,
  triggers, flows, pages, LWC, aura, custom metadata, scheduled jobs it can see in
  the repo), because a referenced class cannot be deleted;
- claim nothing, change nothing, and stop.

From that report Claude writes the **expected change list** for the build prompt.

## Stage 4: the build prompt, with expectations

The build prompt's scope names exact files, never folders. It carries an
"Expected changes" block that says, per file, what will change and nothing else:

```
Expected changes (anything else is a defect, stop and report it):
- force-app/main/default/classes/MapExportService.cls: one line changed, the
  WHERE clause near line 722 gains "AND Status__c != 'Closed'".
- force-app/main/default/classes/MapExportServiceTest.cls: two test methods
  added near line 880; no other line changes.
- No other file changes. No reformatting, no API version bumps, no renames.
```

The prompt also tells the CLI:

- claim exactly those files first, with
  `claims.cmd claim --run-tag <run tag> <file> <file> ...`, and that **sending
  this prompt is Alex's approval of those claims**, so the CLI does not stop to
  ask; deletions are claimed too;
- change only those lines, with Edit and Write (the guard refuses file changes
  made through the shell), and stop when the change is made: **no deploy in this
  prompt**;
- hand every report back by writing it to `.clip/last-report.md` and running
  `clip.cmd --tag <run tag> --last`. The shared Switchboard rules (loaded at
  session start in every repo on Switchboard's list) already say this, so a
  prompt only needs to repeat it for a session started before the rules were
  installed. A report held for personal data is released by Alex with
  `clip.cmd release <id>`;
- end with "Scope vs changes" and "Next step's scope", as cli-workflow requires.

## Stage 5: the review gate

When the build report comes back:

1. **Claude checks the attached change list** ("Changes (attached by clip, not
   written by Claude)") against the expectations, file by file and line by line,
   and says plainly whether they match. Any extra file, extra line, whitespace
   churn or metadata change is raised as a defect. A missing change list is
   itself a defect: stop.
2. **Alex checks it himself.** The step tells him exactly what he should see, so
   he can confirm at a glance:
   - **<code> worktree VS Code window:** open Source Control (Ctrl+Shift+G).
   - Expected: exactly N files. File A: one line changed near line 722, the
     filter added. File B: two methods added near line 880. Nothing else.
   - Feedback: pass or fail, or a screenshot.
3. Only after both pass does the deploy prompt go out. A mismatch goes back to
   the CLI as a follow-up (`s3b`) to undo the extra changes, then the gate again.

## Stage 6: sandbox deploy and tests

The deploy prompt asks the CLI to run `sb deploy <sandbox alias>` then
`sb test <sandbox alias>` in the worktree. The wrapper:

- deploys only this thread's claimed, changed files, under a short sandbox lock;
- runs only the project's test classes (RunSpecifiedTests);
- first retrieves the same components from the sandbox and refuses, with the
  diff, if someone changed them through Setup. That is a stop: show Alex the diff
  and decide with him;
- refuses click-tier changes until Switchboard's Phase 5. **Click tier includes
  any deletion** (destructiveChanges), field deletes or type changes, profiles,
  permission sets adding system permissions, org settings, and triggers or active
  record-triggered flows in partial and full sandboxes. For those, Alex deploys to
  the sandbox by hand (Stage 7's commands with the sandbox alias).

If `sb deploy` refuses because it cannot confirm the org is a sandbox, do not
log in again on a guess: have Alex run `sb org verify <alias>` in the worktree
terminal first, and take a mismatch to the Switchboard thread.

The report must give: the deploy result, a pass or fail line for every test
method (`sb test` prints them, failures first, with the cause but never the
message text, which can hold record data), and **coverage per changed class**,
which `sb test` also prints. Every changed class needs at least 75%, and coverage
must not drop. Then Alex checks the behaviour in the sandbox, with test steps in
cli-workflow's testing format.

### The test-only loop

Getting coverage up often takes several rounds while the CLI learns the org. Once
the main change has passed the review gate, the deploy prompt may let the CLI
loop on its own: edit the test class only, `sb deploy`, then
`sb test <sandbox alias> --round-note "<one line: what this round changed>"`
(`--new-loop` on the first round). Each round is recorded in
`.clip/test-loop.json`, never committed, and `sb test` ends with one verdict:

- `CONTINUE: round N, <why it's progressing>`: go on;
- `STOP: same error twice`, `STOP: coverage flat for 2 rounds` (only while a
  changed class is under the minimum), `STOP: ceiling of 15 rounds` or
  `STOP: coverage dropped`: stop and report every round's note;
- `DONE: all tests pass and every changed class is at or over 75%`.

The numbers are per-repo settings in repos.json (`testCoverageMin`,
`testSameErrorStop`, `testFlatCoverageStop`, `testMaxRounds`), tuned after
dogfooding. A round that touches anything but a test class ends the loop and goes
back through the review gate.

**Smart-test rules** for every round, checkable from the report:

1. **Read the org before writing test data.** For each object the tests create:
   its required fields, validation rules, record types, and the triggers and
   flows that fire on it (from the repo, plus a describe in the sandbox).
2. **Every round names its change** in its `--round-note`, so no fix is retried.
3. **Fix causes, not symptoms.** Never catch an exception or skip an assertion to
   make a test pass, and never `SeeAllData=true`.

## Stage 7: production (Alex only)

Claude writes the steps; Alex runs them, always in his own terminal, never by
link. Always validate first, then quick-deploy the validated job, so what runs in
production is exactly what was validated. The first step of this stage repeats
Stage 0's production login check.

Every production step runs in the **<code> worktree terminal**, and its copy box
starts with `Set-Location "<absolute worktree path>";`. The `sb prod` commands
refuse inside a Claude session, so they are always Alex's.

**Validate**: `sb prod validate <code>`, once built (switchboard_prodrepo-w3k);
until then:

```
Set-Location "<absolute worktree path>"; sf project deploy validate --source-dir "<absolute path to file1>" --source-dir "<absolute path to file2>" --target-org <production alias> --test-level RunSpecifiedTests --tests <TestClass1> --tests <TestClass2>
```

- the `--source-dir` paths are the project's changed files only
  (`git diff --name-only` against main), each as an absolute path in the worktree;
- Alex reports the Job ID and the number of tests run, and **the test count must
  match the last `sb test` for this code**. A different count is a stop, before any
  quick deploy.

**Deploy** what was validated: `sb prod deploy <code>`, once built
(switchboard_prodrepo-w3k); until then:

```
Set-Location "<absolute worktree path>"; sf project deploy quick --job-id <job id> --target-org <production alias>
```

- **any component reported Unchanged is a failure**: it means production didn't
  get what was validated. Stop and look;
- afterwards, **retrieve the deployed components from production** into the
  worktree (`sf project retrieve start --source-dir "<absolute path>" ...`) and
  compare with `git diff`: no difference, ignoring line endings, is a pass. Any
  difference is a failure.

**Data changes** never run from this stage's terminal steps: they go through the
"Data operations" flow below, ending in a data operation link.

**Deletions** use a manifest pair the CLI writes in the worktree (scope it:
`manifest/destructive/package.xml`, empty of members, and
`manifest/destructive/destructiveChanges.xml`, listing the classes):

```
Set-Location "<absolute worktree path>"; sf project deploy validate --manifest "<absolute worktree path>\manifest\destructive\package.xml" --post-destructive-changes "<absolute worktree path>\manifest\destructive\destructiveChanges.xml" --target-org <production alias> --test-level RunSpecifiedTests --tests <a test class that still exists>
```

Before any production deploy, Claude names: the exact files, the test classes,
what changes for users, and anything Stage 8 must follow.

## Stage 8: after production

In order:

1. Post-deploy configuration, if any (see "Often forgotten" below), and any
   scheduled job (see "Scheduled jobs").
2. **Finish is one gitpush finish link**: `queue_switchboard_git` with the code
   and gitpush mode `finish` (finish mode `pr` pushes the branch and opens the pull
   request). The link closes the worktree's VS Code window itself, so **there is no
   "close the window" step**. The link ends the reply. When the `git <id> done` line
   arrives, Claude reads the run with `get_switchboard_run` and **takes the pull
   request link from its result**, never asking Alex for it. The terminal fallback
   (cli-workflow's "Closing out a project") is the only place a window-close step
   still appears.
3. Alex merges the pull request (GitHub, or `gh pr merge`), then pulls main.
   main now matches production. Merge right after the deploy succeeds, even when
   verification takes days. Mark PLAN.md deployed (date and job id).
4. **Post-deploy checks**: PLAN.md's "what to check after", including every
   scheduled job rescheduled exactly as it was, and the failure threshold.
5. **Verification window**: a pause point (below), waiting on verification (what
   to check, and when). The thread stays open until Alex confirms the fix worked.
   A data stage that waits on verification runs only after it.
6. Closeout: mark the fix's intention done, set a delete date on any Drive file
   holding personal data, and rename the chat. The Project closes only when its
   last fix is done; the diagnosis thread closes with it.

## The fix plan and rollback plan (in the repo)

Before Stage 7, the CLI writes `fixes/<code>/PLAN.md` in the client repo,
committed with the fix's pull request: the problem numbers, the approval record
(date and exactly what was approved), any fix this one depends on, the files,
settings steps and data operations, the deploy order, what can't be undone, what
to check after, the failure threshold that triggers a rollback, the Drive path,
and the **rollback plan**:

- **reverse order**: what went in last comes out first;
- code: redeploy the previous versions from main's commit before the merge
  (validate, then quick deploy), or a destructive deploy for added components;
- settings: the old values, step by step;
- data: the data-ops backup file and the command that loads it back;
- when the new data only makes sense to the new code, code and data roll back
  together, in the order named here.

## Before production: check for drift again

Right before Stage 7's validate, retrieve the fix's components from production
and compare them with main, as Stage 6 does for the sandbox. A difference means
someone changed production since the sandbox test: stop and decide with Alex.

## When things go wrong

- **A new problem found mid-fix**: stop and report. It goes back to the diagnosis
  thread as the next problem number. The scope never grows quietly, and anything
  outside what the client approved needs approval first.
- **The fix fails in the sandbox**: the cause was wrong. Back to the diagnosis
  thread, rather than patching here.
- **A production deploy fails**: a Salesforce deploy is all or nothing, so nothing
  is half deployed. Read the errors, fix in the worktree, back through the gate.
- **A data run stops**: the window says what already changed and the run's
  failures.csv holds each failed record. Nothing is undone or rerun until the
  cause is understood and Alex decides. An undo is its own link; a stopped count
  needs a fresh pre-check.
- **Two fixes on the same components** deploy one at a time; the second waits
  until the first's verification window closes.

## Pause points

There are three:

1. the client's approval of the fix (in the diagnosis thread);
2. the client's approval before production, when the client wants it (after
   Stage 6);
3. the verification window after production (Stage 8).

**At a pause point, before the reply ends**, Claude does all three, so it reads as
paused, not stalled, and can be picked up cold:

1. **An Alfred intention** under the Project, in the Work context, due on the
   check's date, **with the reminder on it**. Its note opens with one sentence on
   where things stand, then the steps for that day, then the line to paste into
   this chat to resume.
2. **`update_project_plan`** with where_now, next_step, waiting_on and the date;
   `waiting_on_kind` is `decision` for a client approval and `alex` for a
   verification window.
3. **`log_activity`** with kind progress.

**Each check's query covers every day since the last check**: a daily count over
the whole gap (for example `GROUP BY DAY_ONLY(CreatedDate)` over
`LAST_N_DAYS:<n>`, n being the days since the last check), never only
`YESTERDAY`, so a missed day can't hide a failure.

## Rollbacks

A rollback is its own thread, project code and Alfred intention under the same
Project, started from kickoff text this thread writes. It runs the PLAN.md
rollback plan, with the same rules: Alex runs production, sandbox first when time
allows, and main ends matching production. What can't be undone is reported to
the client, not promised.

## Scheduled jobs

Claude never schedules, aborts or reschedules a job. Alex does, from steps written
here:

- **Deploying a class a scheduled job uses** fails while the job is queued,
  unless production's Deployment Settings allow deployments with pending jobs.
  Before the deploy, Alex notes the job's name, schedule and next run (the
  Scheduled Jobs page:
  `sf org open --target-org <production alias> --path /lightning/setup/ScheduledJobs/home`),
  aborts it, deploys, then reschedules it exactly as it
  was.
- **Rescheduling:** the Apex Classes page
  (`sf org open --target-org <production alias> --path /lightning/setup/ApexClasses/home`),
  Schedule Apex, for weekly or monthly schedules. A cron schedule (hourly, specific minutes) needs one line of
  anonymous Apex that Alex runs himself in the Developer Console; Claude writes the
  line, with the cron expression explained in words, and Alex checks Scheduled
  Jobs afterwards.

## Data operations (run pages)

Some fixes need records touched: a re-sync, a backfill, a cleanup. Every write to
client records goes through Switchboard's run pages: a **pre-check** link, then a
**data operation** link naming that pre-check, and an **undo** link if needed.
Alex approves each on its Alfred run page, and the helper runs it in a window on
his PC with EXPECTED and RESULT on every step. Nothing else writes client records
except a HAND-RUN APEX step (rule 2). Prompt, report and step-format rules are in
cli-workflow.

**Retired, and refusing:** `sf_dataop` and `sf_datawrite` (their queue tools say
"RETIRED: DON'T CALL THIS TOOL"), `sb prod dataop` and `sb prod dataop-link`,
`sb rehearse --plan`, every batch start outside a logic run, and the
reverse-batch undo. Plan files and stamps belonged to those paths.

### Which way to write

- **A bulk data operation:** insert, update, upsert (by an External ID field) or
  delete, on one object or as ordered steps across several, where a later step
  can use the Ids an earlier one created. Undelete is not offered.
- **A logic run**, when logic must re-run: a temporary batch class built from the
  repo's `salesforce/templates/logic-batch/`, written with its test. The data
  operation deploys it, checks it matches the reviewed commit, starts it and
  removes it, in three phases (below). Its code is reviewed on Alfred's code
  review page and recorded with `record_switchboard_code_review` before its link:
  the full 40-character commit as `commit_full` (pushed to GitHub), findings and
  notes as `{path, line}`, and no file text. The desktop helper sends the diff
  at that commit itself; until it arrives the page says "Waiting for the desktop
  helper's diff" and Alex can't mark it reviewed.

### Building the request

1. Claude builds the run request: the problem, the target and rehearsal orgs, the
   operation, the selection (an Id list or a filter), the expected counts and
   the tolerance for failed rows (0 unless the request argues for more).
2. `sb manifest <request.json> [--pre-check <run folder>] [--base <request.json>]`
   builds its manifest and, for a data operation, its rerun_manifest. A manifest
   that differs from what the module builds is refused before step 1.
3. Claude queues it with `queue_switchboard_run_request` and gives Alex the link
   from `issue_switchboard_run_link`. Corrections go through
   `correct_switchboard_run_request`.
4. An insert's or upsert's sandbox TEST rows come from Alex's terminal:
   `sb test-rows <code> --object Contact|Lead --n <1 to 200> --file <name>.csv`
   with `--set Field=Value`, `--key <Field>` and `--keys-from` as needed. The
   guard refuses it in a Claude session.

### Link 1: the pre-check

Alex reads the run page and approves; the window runs:
- **On the target org:** the count (listed or by filter), whether the login can
  change (or delete) the records, the automation that will fire, the backup of
  every selected record (kept on his PC), and by kind the children, blanked
  links, blocking links, parents and unused unique values.
- **The sandbox rehearsal:** TEST records created, the operation rehearsed, its
  undo rehearsed (not for a delete), then the TEST records deleted or kept.
- **A logic run adds:** the sandbox code confirmed, its tests run, the predicted
  and searched counts checked, and the class's removal rehearsed.

### Link 2: the data operation

It names its pre-check. The window checks the records still match the backup, the
login can still write and the automation is unchanged, then asks Alex to **type
the exact count in digits**; anything else stops it with nothing written. Then it
writes, reads every record back and saves the results.

A logic run is three requests on the same page, one button each (three PINs on
a vaulted org):
1. **Deploy and count:** checks the commit is on GitHub, deploys the class and
   its test with named tests, each file taken at the reviewed commit, reads the
   class and its -meta.xml back from production and compares them with the
   commit, and counts. Alex sees PASS or FAIL for each check, and the count.
   Nothing is written; the link stays unused.
2. **Start:** Alex types the count; the request uploads the Id file (or the
   class searches) and starts the batch job, recording its job Id.
3. **Check results:** the class's finish() emails Alex (the user who started
   the batch): status, records processed, errors. **That email is Alex's cue to
   press Check results.** It reads the job by its Id, reads back what the request
   declared it writes, removes the class and its test, and deletes the Id file.
   Don't tell Alex to press it before the email arrives.

### Refusals that matter

- One pre-check backs one data operation; a stopped count needs a fresh pre-check.
- The checks expire 24 hours after the oldest one in use.

### A stop before the write: the resend link

When a data operation's run stops before its write with a fresh count and
nothing changed (its outcome has `stopped.fresh`, `already_changed` 0), the
stopped run's page shows the fresh count and any records changed since the
pre-check (Id, gone/edited/new, who changed it, when), and takes no count.
**Offer Alex a resend link:** `issue_switchboard_run_link` with `resend: true`
on the same request. Its page shows the stop and the records the resend leaves
out; Alex types the fresh count there and the run goes again, its checks first.
Don't offer one after a run that changed records, or once the checks expired
(those need a fresh pre-check). The database refuses a count anywhere else.
- The class in the org must equal the reviewed commit.
- Each org's Id must match orgs.json.
- Failed rows above the tolerance (0 by default) stop the run.
- The guard refuses `sb prod`, the production modules and `sb test-rows` in a
  Claude session.

### Undo (link 3)

It skips any record changed since the run, checks the login and the automation,
takes the typed count, writes, reads back and saves. An update is put back from
the backup; an insert's created records are deleted; an upsert's updated records
are put back and its created ones deleted. A delete has no undo (restore by hand
from the Recycle Bin), and a logic run has no undo page.

### Failed records

Every bulk write, and the undos of update and insert, keep each failure in
failures.csv beside the run's backup on Alex's PC: the record Id (for an insert,
its row number) and Salesforce's full message. The window shows codes and counts,
with the message only for safe-list codes; Alfred gets the codes only when a run
stops. Two gaps, fixed in Switchboard 3.0's phase 7: **a logic run keeps no
reason per record** (and nothing if its job fails whole), and **an upsert's undo
writes no failures file**. Until then, tell Alex before any client logic run that
he will see counts, not reasons.

### Reporting a run

- Claude reports the window's own results, step by step, never its own
  comparison of the numbers.
- A stop is passed on whole: what already changed, where failures.csv is, and
  the next move. An undo is offered only as its own link, once Alex decides.

### Checks outside a data run: the prediction card

A check whose result is predicted and lies outside a data run uses the card:
**Predicted, Actual, PASS/FAIL**. That covers the morning checks after a code fix
and the closeout checks. Pure diagnosis is exempt. Inside a data run the
prediction is a knock-on row instead.

### Closeout

- **A logic run cleans up after itself:** its Check results removes the class,
  its test and its start marker, and deletes the Id file, unless the client keeps
  temp code (`sb client temp-code <client> on|off`).
- **Anything left** (Check results couldn't remove it, or the run stopped after
  Deploy and count) goes through the removal page (remove_temp_code): it finds
  the kept class, validates the removal, takes the typed count, removes it,
  deletes the Id file and confirms it's gone.
- **Kept sandbox TEST records** go through "Delete sandbox test data".
- **Checks** after the fix are prediction cards (above); permission changes stay
  as Setup clicks Alex makes, each checked straight after.
- A production deploy made outside `sb prod deploy` is recorded with
  `sb prod record <code> <deploy Id>`, which the CLI may run with `--dry-run`.

### The record

Every operation leaves a record, so months later anyone can see exactly what was
done:

- **In the repo**: the run request, committed with the fix's pull request, and
  PLAN.md naming the pre-check, the data operation and any undo.
- **On Alex's PC**: each run's folder with its backup, Id files, results and
  failures.csv. Record values never leave his PC.
- **Ids and changed values only, never names, emails or amounts.** If the client's
  agreement doesn't allow record Ids in the repo, or a changed field is personal,
  keep those files in the project's Drive folder (Alex's Secorus Google Drive,
  `<org>/<client>/<project name>/<project code>/`) with a delete date 90 days
  after closeout (D10), and point to it from PLAN.md.

## Diagnosis scripts

Diagnosis isn't restricted by the data-operations rules. **Read-only anonymous
Apex, run by Alex, is still allowed** for it.

- Every diagnosis script starts with the line `// READ-ONLY`.
- **Before handing one over, Claude checks it holds no write**: no `insert`,
  `update`, `delete`, `upsert` or `merge`, and no `Database.*` write call. A
  script with one is not a diagnosis script: it goes through "Data operations".

## Salesforce reads (by link)

Claude reads org data only with `queue_switchboard_sf_read` and
`get_switchboard_sf_result`, in claude.ai. The CLI can't: the guard refuses both
tools and `sf data` in every CLI session.

- **A read is SELECT queries** (7b contract, section 9): pass `alias`,
  `production` and `queries`, 1 to 10, each `{label, soql}`. The label is 1 to
  60 printable characters, unique in the read, and names its result. The soql is
  one SELECT: any valid SELECT, with relationship fields, GROUP BY, HAVING,
  aggregates and subqueries. Only its first word is checked; Salesforce judges
  the rest, query by query.
- **Each query is at most 15,000 characters once encoded for the address**
  (contract section 9). That is Salesforce's limit, not Switchboard's: the
  helper sends each query in a GET request's address through Salesforce's REST
  query API, and Salesforce caps the request head at about 16 KB. It is counted
  as `encodeURIComponent(soql)`, so a space or a double quote counts 3 and an é
  counts 6; letters, digits and single quotes count 1. The queue checks it once,
  before Alex approves, and names the query and its encoded length. Shorten a
  long query (fewer fields, a shorter Id list) or split it across labels. The
  whole read is at most 100,000 characters. One query that breaks these rules refuses the whole read
  before anything is read.
- **There are no read levels.** The old levels (`objects`, `metadata`, `ids`,
  `data`), the structured filters, `group_by`, the describes and PRODUCTION FULL
  DATA are gone, and so is the `level` in org setup. Reads are SELECT only: a
  field or object lookup is a SELECT on EntityDefinition or FieldDefinition
  (the helper allows those), or use the repo's metadata.
- **Every read is approved by Alex's click.** The page shows the org once in its
  production or sandbox banner. Then it shows each query, numbered with its
  label, with its SELECT in full and a tag:
  - **Counts only** when the SELECT list holds only COUNT(), aggregates (SUM, AVG,
    MIN, MAX, COUNT_DISTINCT), Id, CreatedDate and LastModifiedDate;
  - **Returns record values: <the fields>** for any other field, grouped
    fields included: a field in GROUP BY comes back as one value per group.
    Subqueries, TYPEOF and FIELDS() always return record values.
  The tag is a label for Alex, never a refusal.
- **The limits:** the kill switch (`sf_reads_enabled`), a budget of 20 reads per
  10 minutes and 200 a day, and 1,000 rows a query.
- **Results live in Alfred for at most 10 minutes** and come back once: fetch on
  the "sf <id> done: N of M queries" line (N ran), or plain "sf <id> done" until
  the extension posts the count. `get_switchboard_sf_result` returns every
  query's result at once, by index and label. A failed query carries only
  Salesforce's status and error code. The read log keeps each query's label,
  its approved SELECT, its row count and any error, never rows.
- **Ask the least that answers the question, and put the queries a hypothesis
  needs in one read:** a COUNT() first (a GROUP BY count shows each group's
  value, so it returns record values), then Ids with their
  dates, then only the fields a hypothesis needs, with a LIMIT. Prefer a query
  the page tags Counts only. Whatever Claude reads stays in the chat
  history, so summarise rather than repeat rows, and for names, emails or amounts
  ask whether Alex would rather run that query himself.
- **Raw rows never go to a CLI prompt.** The CLI gets Claude's summary.

For diagnosing a client's reported problem, use the sf-diagnose skill.

## Test class rules

- Every changed or new class keeps at least 75% coverage, and coverage never
  drops because of the change.
- Tests are written with the change, not after it.
- New tests cover the positive case, a negative or error case, and bulk (200
  records) where the code runs on many records.
- Test data is created in the test (`@TestSetup` or the method); never
  `SeeAllData=true`.
- The smart-test rules and the test-only loop are in Stage 6.

## Often forgotten after a deploy

- Field-level security, even when object permissions exist.
- Profile or permission set access for new fields, classes or pages.
- Adding a component to a Lightning page or tab (often deferred until after
  production is verified).
- Scheduled jobs that were aborted for the deploy.

Track each one as its own step, with what Alex should see when it is done.