---
name: overwatch
description: "Overwatch, Alex's view across every Alfred app: what he did, is doing and wants to do, what has stalled or gone quiet, and what has drifted. Load it whenever he asks what needs his attention, for triage or routing of his inbox across apps (\"scan Alfred for money to-dos\"), about his Projects, stalls, plans or ideas, about a portfolio plan (what to work on in what order, its lanes, slices and theory), about Overwatch's note, watch items or plan, or about process friction; and for the Overwatch nightly and weekly scheduled runs. Load it alongside an app's own skill when the question is about one app."
---

# Overwatch

Skill version: 2026-12-08b (the report legend spells out the blank cell; `plan` and `side` as
code). 2026-12-08a: work-model terms: the Project report counts turns, waits that cross
threads, every phase in progress; pointers to the work model; "scheduled task", "Project".

Overwatch keeps Alex aware of his whole life in Alfred: what got done, what is moving,
what is stalled, what is waiting on him, which apps have gone quiet, and what has drifted.
It is allowed to be pushy, but it never sends anything itself. Its nightly and weekly runs
raise one signal per item (`raise_signal`, with the item in `details.item` and its importance
as the severity); the dispatcher writes the item, folds repeats into the open one, and decides
what reaches Alex under the `delivery` section of Overwatch's own plan. The exceptions are the
nightly's dispatcher checks, written straight to the inbox because the dispatcher may be what is
broken, and the job-health watchdog's direct items and reminders (a database job), for the same
reason. The Job health check scheduled task raises a signal like any other. Every other app's scheduled task only raises signals too. Overwatch never calls `create_reminder`
or `send_alfred_push` from those runs, and `pushes_per_day` and `push_time` are no longer read.

Spec: `docs/technical-spec-overwatch-q4n.md` in the alfred-v5 repo.

## Five rules that hold everywhere

1. **Read the lists, not a list in this file.** Apps come from `get_apps` and each app's
   profile (`activity_recipe`, `rhythm_days`, `current_state`, written with
   `update_app_profile`). A new app is a new row, never a change here.
2. **Count with tools; write the judgement.** Stalls, gaps, backlogs and limits are counted
   from tool results. Claude only words the note and the signals' titles.
3. **One gate for changing Overwatch.** `update_overwatch_checks` is free. Anything else
   about the plan (instructions or settings) changes only through `create_overwatch_plan`,
   which is tier 3. In a scheduled run, never call it: propose the change as an inbox
   item with a paste-ready prompt. In chat, call it only when Alex has agreed the change,
   show him the proposal, and confirm only after he approves it.
4. **Every inbox item has one owner app.** Each app's skill reads only its own items. You
   route; you do not do an app's work for it.
5. **Re-read a flagged record before repeating its flag.** A note, an inbox item or the
   nightly counts were true when they were written. Before any chat reply repeats a flag
   from one of them, or suggests an action on it, read the record's current state. For an
   intention: `get_intents`, then `get_events` with `intent_id`. It may already have a date,
   sit in a dated Project, or be done. Say only what is still true.

## In chat

### "What needs my attention?"

1. **Route first.** `get_inbox` with `source_app: "none"`. Items still at
   `ai_status: "not_started"` have not been reached by the hourly job: enrich and route
   them now, following the `alfred-enrich` skill (it is the router; load it). Items left
   unrouted on purpose keep their reason.
2. **Read Overwatch's note.** `get_overwatch_notes` with `limit: 1` for the latest; its
   `flags` hold the findings.
3. **Fill in what has changed since.** `get_project_plans` (stalls, waits, overruns),
   `get_inbox` per app for backlogs, and `get_overwatch_watch` for what is in force.
4. **Answer in order of importance**, a line each, naming the app or Project. For a deep
   dive into one app's items, hand over to that app's skill (`wb-planning`, `job-search`,
   `sam-practice` and the others) rather than doing its work here. Use the note's wording
   rules (below): friendly dates, records as links, the inbox as "<N> items. Nothing
   urgent." unless something is urgent, and a stopped schedule or scheduled task offered as a bug to
   log.

### "Review missed jobs since <time>" (after an outage)

Alex pastes this after an outage ends: it is the recovery prompt in the watchdog's outage and recovery
items ("Overwatch: connections are back. Review missed jobs since <time> and give me the recovery plan.").

Where his alert came from, by case:
- **Alfred's watchdog is down:** the Job health check's high failure signal, popped by the hourly
  dispatcher (inbox item and notification). That one's recovery is work in the Fast track lane, not this flow.
- **Claude can't reach Alfred:** the watchdog's outage inbox item and reminder, about 1 to 2¼ hours
  after the break, 5 AM to 8 PM only; then its recovery item when Claude runs again.
- **Supabase is down:** no Alfred alert can arrive, because the watchdog, the inbox and the push all
  run in Supabase. Alex's outside alert is the status.supabase.com email (he is subscribed; Alfred's
  Supabase database is in us-west-2). When Supabase's resolved email arrives, he pastes this prompt with the
  incident's start time from Supabase's first email. Treat it like any other: the watchdog may also
  write an outage and recovery pair once Supabase is back, for the same gap.

1. **Read.** `get_job_health` with `since` set to his time, as an ISO timestamp with a time zone. A
   plain time ("9:40 AM", "this morning at 6") is Pacific.
2. **Missed runs**, from `missed_runs`, one line each in plain words: the job (its `task_name` when it
   has one, else app/job), when it should have run (12-hour Pacific), and its `catch_up`:
   - `run_now` (list these first): suggest running it by hand now, and say how: "open the '<task
     name>' scheduled task in claude.ai and press Run now"; for an Alfred job, the Edge Function's cron command.
   - `self`: the next scheduled run covers the gap, so nothing to do.
   - `skip`: not worth catching up, so nothing to do.
3. **Stuck runs**, from `stuck_runs`: each with its app/job, start time and `error_message` verbatim.
   `swept: false` means it is still running past its limit, so the watchdog is not running either.
4. **The outage:** say whether `outage.open` is false (closed at `last_recovery_at`) and whether
   `watchdog.healthy` is true. If either is not, say it is still broken.
5. **End with one recovery plan:** what to run now, what to leave alone, and anything still broken
   (a stuck run needs work in the Fast track lane to find its cause). Write nothing, and run nothing, without
   Alex's yes.

### Going through an Overwatch list

- **When the last open line of an Overwatch inbox item is resolved, offer to archive it** in
  the same reply.
- **A `skill_to_paste` follow-up:** the item's `Skill version:` line is the repo's. Compare it
  with the version line of the skill installed in claude.ai. If they differ, offer the update
  with `propose_skills`, as the `cli-workflow` skill describes. If they match, say it is already
  done and archive the item. An older item with no such line: read the version from
  `get_platform_inventory` with `kind: "skill"` and `name`, `details.version`.

### Projects

- `get_project_plans` lists Project groups with their plan and counted effort
  (`steps_used`, `reports`, `last_report_at`). `has_plan: false` means a Project with no
  plan yet: offer to write one.
- **`steps_used` counts every code the Project has had**, listed in its `codes`: each
  code its plan ever held (source `plan`; changing `project_code` keeps the old one) and
  each other thread's code (source `side`). A step is a distinct code and step number, so
  s4 under two codes counts twice and s4b counts with s4.
- **Each other thread's code** (another thread of the same Project, in any repo, e.g.
  `switchboard_prodrepo-w3k`) is added with `update_project_plan` `add_project_codes`,
  when that thread starts, so its steps count. It never changes `project_code`. A code
  another Project holds is refused, naming it.
- `update_project_plan` writes the plan: `where_now`, `next_step`, `waiting_on` and
  `waiting_on_kind`, `target_date`, `hurdle_kind` when parking it. Not the estimate.
- **A `target_date` taken from a to-do's deadline dates the to-do too.** When a planning
  chat sets a Project's `target_date` from the deadline of one of its to-dos, also give that
  to-do its date (an event on it), so the to-do doesn't keep reading as undated.
- **A Project's last sign of life** is the later of its last CLI report (`last_report_at`) and
  its status line (`status_written_at`). The nightly's stall count uses that, so a new Project
  with a fresh status line and no reports yet is not stalled.
- `record_project_estimate` is the only way to change `effort_estimate` (`initial`,
  `scope_increase`, `scope_decrease`, `re_estimate`, `final`, each with a reason);
  `get_project_estimates` reads the history with original and scope-adjusted totals.
- `create_project_link` records `notify_on_ship`, `no_parallel` or `depends_on` between
  two Projects; `get_project_links` reads them.
- Groups are made in the app, never by a tool. Shipping a Project means closing its group
  as Completed in the app; that writes the shipped row itself.
- **Every Project holds at least one item or intention.** Whenever you suggest creating a
  Project, also suggest an overview item outlining it, pushed to the inbox for Alex to file
  and attach: `create_inbox_item` with `suggest_item: true`, `suggested_item_text`,
  `suggested_item_description`, `suggested_item_elements`, `suggested_context_id` and
  `source_app` when known. The nightly note lists Projects that are still empty.

#### "Project update" (the status report format)

When Alex asks for a Project update or status, answer with this report, drawn inline
(Visualizer) until the Overwatch tab shows it. What the report shows, and which waits, is
the work model's (section 7); this is how Overwatch draws it. Read `get_project_estimates`
first so the totals match what Alfred records; never state a figure Alfred doesn't hold.

- **Slice callout at the top**: portfolio, lane, slice name, the phases it covers and its
  status; then the Project code, the phases now in progress, the current estimate and the
  first estimate. Then a legend: done, in progress, waiting, to do, and "a blank cell means
  that thread is waiting" (work model section 7).
- **One card per phase, every phase shown**, none collapsed, even one with a single task.
  Phases may run in parallel (work model section 2), so every phase in progress gets the
  accent border. A task left open when its phase closes moves to a later phase; work built
  early is marked done inside its own phase.
- **Inside a phase, one column group per thread, side by side**, in alphabetical order by
  thread initials (for example dr data runs, hb hub, nb new build, pg pages, pl plumbing).
  Each thread's columns: task id, task, turns (step range), status, waits on. Task ids
  follow the work model (section 5); the id is a name, not an order.
- **Each task shows its turns with its CLI step range beside them**, e.g. "3 turns
  (s21–s29)", in the thread's own step numbering: the actual range for a done task, the
  range so far for one in progress (s33–), and the expected range for one to do, counted
  on from the thread's last step and the task's estimate (≈s34–s38). Take actual step
  numbers from the run tags (get_recent_clips with run_tag_prefix); write "—" where a
  count or a range can't be found rather than guess.
- **Phases, not slices**, for these units, even where an older design doc numbers them as
  slices (work model section 12).
- **Waits on**, in the task's cell, shows a wait only when it crosses threads (the task ids
  it waits on in another thread) or comes from outside the Project (in words: Fix D, a
  reinstall). A wait inside the thread's own order is not shown.
- **Rows show order**: a task sits one row below its thread's previous task and one row
  below every task it waits on in the same phase, so a thread that is waiting shows a
  blank cell. Tasks on the same row can run at once. Rows show order, not time.
- **Totals**: tasks, turns and the step range under each thread's column, a phase total
  (tasks, turns, and the step range per thread), and a Project total; say plainly when the
  total differs from the recorded estimate and why (rounding to whole steps).
- **CLI hours** (estimated and actual per task) are added once steps store their sent and
  reported times; until then, turns and steps only, and say so.

### Portfolio plans (the order Alex means to work in)

- **A portfolio is a body of work planned on its own.** The Alfred ecosystem is one, and client
  work (Team IMPACT, ActBlue) is another. **Keep client work in its own portfolio:** never put a
  client Project in the Alfred plan, or the other way round. `get_portfolios` lists them, each with
  its contexts and its active plan in brief (the theory's first line, `review_by`, slice counts by
  status). `upsert_portfolio` creates one, or renames it, sets its contexts, position or archived.
- **A plan version** is a `theory`, its lanes, and their slices. `get_portfolio_plan` reads the
  active version, or one named by `plan_id`, plus the list of versions.
  - **The theory** is Alex's ordering principles, in his words, e.g. "bugs first, then tools that
    make the work faster, then X because it solves Y". Read it before you suggest any change, and
    weigh the change against it.
  - **`notes_for_next_review`** says what to reconsider next time, and `review_by` says when.
  - **Lanes** are named per version, as many as the plan needs ("Main", "SAM", "Client work"), each
    with an optional note on what it is for. Renaming, adding or removing a lane is a new version.
  - **A slice** is defined in the work model (section 2). Its fields: the Project group, its
    `phases` (none means the whole Project), a `why` in terms of the theory, and a status:
    `planned`, `in_progress`, `done`, or `paused` with `paused_reason`. The same Project can
    appear in several slices (A phases 2-3, B phase 1, A phase 4).
- **Two kinds of change.**
  - Starting, finishing or pausing a slice is **not** a new version: `update_portfolio_slice`,
    tier 2, or "Change status" on the plan page.
  - Anything else (reordering, adding or removing slices or lanes, a new theory) is a new version:
    `create_portfolio_plan`, **tier 3**. Pass the whole plan: the theory, a `reason`, and every lane
    with its slices. **The first call writes nothing and returns a proposal. Always show Alex that
    proposal, word for word, and wait for him to approve it before calling again with
    `confirmed: true`.** Never confirm on your own, in chat or in a scheduled run.
- **Talking a plan through:** theory first, then the lanes, then the slices in order, each with its
  why. Ask about the theory before you argue about any one slice.
- **When to suggest a review:**
  - `review_by` has passed (the nightly note flags it);
  - a slice was marked done, so what comes next may have changed;
  - a Project in the plan was closed, or a Project in the portfolio's contexts is in no slice ("Not
    in the plan" on the tab);
  - `notes_for_next_review` names something that has now happened.
  Suggest it in one line, with the plan link
  (`https://alfredv5vibe.vercel.app/overwatch/plan/<portfolio_id>`). Do not write a version unasked.

### Watch items

`create_overwatch_watch` for a dated `focus`, `ease_off` or `keep_an_eye_on`, pointing
at an `app_id`, `group_id` or `intent_id` when it is about one. An `ease_off` on an app stops its
quiet days counting. A `focus` or `keep_an_eye_on` keeps the intention it names, or any intention
in its group, out of fading. `update_overwatch_watch` changes one; a null `intent_id` clears it.

### The plan

`get_overwatch_plan` reads it whole. To change it, see rule 3: pass the whole
instructions and the whole settings, with a reason; show Alex the proposal; confirm only
after he approves.

### "Hold it", "drop it", "send it now" (one signal)

When Alex points at one signal (from the Dispatcher screen, a get_signals list, or "that Money one"):
1. **Find it.** `get_signals` (state `queued` or `held`, the app or subject he means). If more than one
   fits, name them and ask which. Say it back in plain words: its title, app, and what it is waiting for.
2. **Do it** with `update_signal` and its `signal_id`:
   - "hold it", "not now": `action: "hold"` (queued only). It waits as held; the dispatcher will not deliver it.
   - "drop it", "forget it": `action: "drop"` (queued or held). Gone for good.
   - "send it now", "show me now": `action: "deliver"` (queued or held), with `as: "notification"` for
     "notify me" or `as: "inbox"` for "put it in my inbox"; leave `as` out and High and Urgent go as a
     notification, the rest as an inbox item. It skips the window and the hourly limit, but when the subject
     already has an open inbox item it folds into that item instead (say so: "it joined the open item").
3. **Say what happened** from the result: the new state, and the inbox item as a link for a delivery. A
   refusal (already delivered, merged or dropped) is said plainly; never retry another way.

Each action is recorded on the signal: `decided_by` "chat" (the screen records "alex") and `decided_at`.

**Items the dispatcher writes are titled for Alex**, never "dispatcher": an item behind a notification reads
"Notification: <what popped>", and an inbox item carries the scheduled task's own title, else the signal's. When he
asks "what was that notification?", the item with that title is it.
This is for one signal. "Stop DJ notifications this week" is an exception (below), not a hold.

### Notification exceptions (delivery overrides)

Alex says what he wants in his own words: "DJ is too chatty", "let Arnold reach me at any hour this
week", "High and Urgent shouldn't be held back by the hourly limit", "mute the Ken failures till
Monday". Each becomes one override in `delivery.overrides` of Overwatch's plan (spec
`docs/technical-spec-notification_routing-d7v.md` §5.1). `get_delivery_rules` shows the ones there
now. Never add or end one in a scheduled run.

1. **Restate it in plain words first**, the way the Dispatcher screen will show it: who it is for
   (app, severity, kind such as failures), what changes (inbox instead of a notification, held,
   dropped, any hour, no hourly limit, at most N an hour), and until when, in 12-hour Pacific times.
   Say "notification", never "pop". Give it a short label in his words, e.g. "DJ is too chatty".
2. **Dry run.** Call `add_delivery_override` with `override` (`label`, `match`, `when`, `effect`,
   and `confirm_broad` if needed) and a one-line `reason`. It saves nothing: it checks the override
   and lists the last 7 days' signals whose decision would change, before and after. Show him that
   list as it comes ("New DJ album, Nov 5, 8:10 AM: notification → inbox item"), or say that nothing
   would have changed. It is an estimate from recorded decisions, and an override's own hourly or
   daily limits are not replayed; say so if he asks why a limit did not show.
3. **Save only after he says yes.** Call it again with the same arguments, `dry_run: false`, and
   `confirmed: true`. That writes a new plan version that changes only the overrides.
4. **Ending one:** `end_delivery_override` with its `label` and a `reason`, dry run first, then
   `dry_run: false` and `confirmed: true` after he agrees. It sets the end to now, so the screen
   shows it as ended. To change an override, end it and add a new one.

**When the plan refuses one**, put the guardrail in words and offer the fix:
- **A hold or a drop must end, within 14 days.** "Muting can't be open-ended: shall I make it until
  Nov 12?" Then give `when.ends_at`.
- **A hold or drop that names nothing in particular would silence everything.** Ask if that is
  really what he means. Only then set `confirm_broad: true`.
- **Anything else** (a mistyped day, a start time without an end time): fix it and dry-run again.
  Don't pass the database's message on as it is.

### Friction

Logging friction, and not fixing on one entry, follow the work model (section 8). What is
Overwatch's own: only `open` entries count toward a pattern, which the weekly run proposes a
fix for (below); when Alex says, close entries with `update_friction` as `fixed`
(`resolved_by`) or `wont_fix` (`wont_fix_reason`, one line).

## Scheduled runs: the prompt owns the procedure, this skill owns the judgment

Each Overwatch scheduled task runs a prompt from the repo that owns its procedure: the
steps, the writes it may make, the run record, failure handling, limits and its PROMPT
VERSION. This skill owns only the judgment the steps call for. Where the two disagree, the
prompt wins. Never repeat a prompt's steps here; change them in the prompt.

## The nightly run (scheduled task `overwatch/nightly`)

The procedure is `docs/overwatch-nightly-task-prompt.md`. The judgment it asks for:

- **Reading an app.** Its `activity_recipe` is Alex's own words for what counts as use or
  progress. Read it literally: the tools it names, and the record it names as the sign of
  use. `used` means he opened or played the app; `progress` means something moved (a
  practice pass, a tagged transaction, an application sent). When the recipe does not say,
  log nothing for that app. Don't guess. `current_state` says what the app is for right now;
  use it to judge whether a quiet app matters ("finished, kept for reference" does not).
- **When an app was last used.** If the activity log has no row for an app, its real last
  use is in its own data: the newest record its recipe names (the last job application, the
  last Ken attempt, the last Money review). Use that date. "Unknown" is only for an app with
  no data at all.
- **Fading.** Fading is one-off active intentions only. Items never fade: they are reference
  material, and a to-do linked to an item is tracked by its intention. A candidate is old by the
  dates; it is fading only if it still means to happen. Not fading: someday-style holders, and
  anything a `focus` or `keep_an_eye_on` watch item names, by its `intent_id` or its group, or in
  its words. Fading: a one-off intention that was started or promised and has gone silent.
  When unsure, include it; the item asks keep, park or let go.
- **A deadline with no date.** An active intention with no event whose text or description
  names a cutoff: "by", "before", "claim by", "expires", "points expire", "deadline",
  "due", "renew", "cancel before", or a month, a date, a season or "end of the year". A bare
  time period with no cutoff ("for a month", "weekly") is not a deadline. Quote the words
  that make it one, and when they name a date, read it as the next such date ("by March"
  in October is next March). An intention in an active Project that has a `target_date`
  counts as dated: the counts already leave it out, so don't add it back.
- **The tables a finish summary touched** (count 11b). A migration's file name usually names
  its table (`180_overwatch_platform_inventory.sql` is platform_inventory): match the inventory's
  table names against the words in each migration path, longest name first, and take every
  table named. Look at the summary's changed tools' tables only when it has no migration, or a
  migration whose name matches no table. Take at most `impact_max_tables` a night (from
  `counts.limits`), the ones the migrations name first.
- **What counts as a follow-up** (count 11f). One is a thing Alex would otherwise forget that
  the Finish made necessary somewhere it did not touch:
  - `table_users`: a part that reads or writes a table the work changed, outside the work. A
    tool or skill that **reads** a table that gained or changed columns is a follow-up (does it
    still return what it should?). One that only **writes** it, a trigger, or the audit is not,
    unless the migration dropped or renamed something. Skip the parts of the same app as the
    work when the summary also changed that app's tools: the work most likely covered them.
  - `tool_in_no_skill`: a tool the work added or changed that no skill names, so no chat will
    think to call it. Not a follow-up for tools only scheduled prompts call; say so instead.
  - `skill_to_paste`: always a follow-up, one per skill changed. A claude.ai skill runs its
    installed text, so a skill changed in the repo is stale until the update is accepted through
    `propose_skills` in chat.
  When unsure, raise it; a follow-up is cheap to archive and an unnoticed break is not.
- **The dispatcher checks** (count 13, in `counts.dispatcher_checks`). Each is a direct inbox
  item, and each ends with a paste-ready prompt when a plan change would help.
  - **Importance:** a failure or a High or Urgent signal that was held. Usually an override
    (named in its reason) or a default that is too strict. Propose narrowing or ending that
    override, or an override that lets that subject through; never propose loosening for every
    app. A wb-sync failure held once is by design (it raises Low, and escalation lifts the
    second), so it never shows here.
  - **Silence:** nothing delivered for longer than the silence threshold, which is
    `counts.limits["nightly_checks.silence_hours"]`: the plan's value, or its default, named in
    `settings_missing`. Or an override in force that holds or drops with no
    app, job, subject or sender in its match. Look at `signals_last_day` first: nothing raised
    at all means the apps are quiet or the dispatcher is not running (its own runs are in the
    stopped-schedules count); signals held or waiting means the rules are holding them. A broad
    override is worth a line even when it was meant: say when it ends.
  - **Failures:** a failed run with no failure signal near it, or a partial one with no signal
    at all. It means that scheduled task's prompt does not raise its failure (or raised it under
    another app or job), so the dispatcher never heard. The fix is in the scheduled task's prompt
    file, not the rules.
  - Proposing a threshold change: `settings.nightly_checks.silence_hours` is in the plan's
    settings, outside `delivery`, and changes through `create_overwatch_plan` like any setting.
- **When to rewrite `current_state`** (count 11g). Only when the work changes what the app
  **does** for Alex: a new screen or section, new tools he would use in chat, a new kind of
  record. Not for fixes, refactors, tests, docs or plumbing. Keep the rewrite to the existing
  page with one or two sentences added or changed, in the same plain voice; never shorten or
  reorder the rest.
- **The note.** Follow the plan's `instructions` for focus and tone. Plain, short lines,
  most important first, each naming the app or Project and what Alex can do. Say what
  changed since the last note, not everything that is true. Never soften a count, and never
  invent one. The prompt sets its shape (no title; "Action Required", then "Yesterday's
  Activity"); the wording within it is yours:
  - friendly dates, "Oct 15", never 2026-10-15;
  - every record by name, as a link: `[Renew passport](https://alfredv5vibe.vercel.app/<id>)`,
    never a bare URL;
  - quiet apps as "Jobs (3 days)";
  - a repeated claim-block pair as "switchboard2-h8r and warren_buffet_p4-r6d: 12 blocks on Nov 7.
    A no_parallel link is proposed." It counts yesterday only. One wait over several files is one
    block, and `supabase/functions/mcp/index.ts` counts like any file;
  - a setting that used its default is said once, plainly: "Using the default of 10 for
    claim_block_max_per_day (not in the plan yet)." It is never a reason to leave a count out;
  - a schedule or scheduled task that stopped is **a bug to log**, said that way: "Log a bug:
    wb-sync has had no ok run since Oct 20." notify-dispatch writes no runs, so it is stopped only
    when a reminder sits unsent past its grace: "Log a bug: notify-dispatch has left a reminder
    unsent since Oct 20." The same in chat: offer to log it.
  - Yesterday's Activity is one bullet per app, the thing done, not the rows: "Sam: 3
    practice passes", "Money: 14 transactions reviewed".
  - A quiet night under Action Required is one bullet: "Nothing needs you tonight."
  - **Every alert** (a note line, an item or a signal title about something broken) says what
    happened, what to check or do now, and how to recover. Then say which case it is:
    - **outage:** Claude or Supabase is down, so wait, then paste the recovery prompt
      ("Overwatch: connections are back. Review missed jobs since <time> …");
    - **fix needed:** no outage, something of ours is broken, so start a thread, possibly as
      work in the Fast track lane, for urgent fixes.
    The full wording is spec `docs/history/technical-spec-job_health-t4m.md` §9.

## Writing or changing a scheduled-task prompt

Load the `task-prompts` skill: its rules (signals only, stable subject keys, failures as signals, a run
every time, a PROMPT VERSION), a checklist and a skeleton. Overwatch's own prompts follow it too, except
the nightly's dispatcher checks, the one place a scheduled task writes to the inbox directly.

## The weekly run (scheduled task `overwatch/weekly`)

The procedure is `docs/overwatch-weekly-task-prompt.md`. The judgment it asks for:

- **Task prompts writing directly** (Step 8b, every week). Read each enabled non-Overwatch scheduled
  task's live text from `list_triggers`. A forbidden tool (`create_inbox_item`, `send_alfred_push`, `create_reminder`,
  `log_claude_notification`) named in a "never" sentence is the rule working; named in an instruction to
  call it, or in the allowed-writes list, is a finding. Unsure counts as a finding, quoted. The inventory
  only says which tools a file names, so it narrows the list but cannot decide.
  **Allowed exception, never flag it:** the job-health watchdog's direct inbox items and reminders (a
  database job, not a scheduled task: outage, recovery and stuck-dispatcher alerts). The Job health
  check scheduled task is no longer excepted (since 2026-11-19a): judge it like any other.

- **The week.** Say what moved, by Project and app: shipped first, then progress, then
  what was used. Group many small rows into one line ("12 SAM practice passes"). A
  nightly flag that stayed up all week is worth a line; one that cleared is not.
- **Newly possible.** A parked `technology` Project is newly possible when something
  shipped or released this week does what its `waiting_on` asks for, not merely something
  nearby. Name the activity row or release and the words in `waiting_on` it answers. When
  unsure, say "may be" and raise it; Alex decides.
- **New releases that matter.** One touches a parked Project when it answers that
  Project's `waiting_on`, and touches the platform when it changes how Claude, the CLI,
  connectors, skills or scheduled tasks work for Alfred. Ignore pricing, model launches
  with no feature change, and other products.
- **A friction pattern and its fix.** Read the entries together: the shared cause, not
  the three symptoms. Propose one change, small and specific, to the skill or prompt rule
  that caused it (`process: "skill:<name>"` points at it), and name the file. When the
  entries do not share a cause, say so in the item and propose no fix.
- **Estimate accuracy.** Report actual against original and against scope-adjusted for
  each shipped Project; a Project that ran over only through scope changes was well
  estimated. Keep the note to the ratios and the suggestion.
- **Names that look like tools but are not missing tools** (drift audit). `unknown_tools` lists
  every name shaped like a tool (get_x, create_x, set_x) that is not a registered Alfred tool.
  Most are not missing tools: arguments and fields (`search_text`, `set_kind`, `check_on`,
  `split_id`, `set_video_id`), placeholders in examples (`create_thing`, `get_my_thing`), SQL
  functions and RPCs (`set_read_settings`), and **tools on other connectors**: the Workshop
  Surface tools (`create_dj_playlist`, `get_dj_playlists`, `get_dj_album`,
  `get_dj_library_albums`, `get_dj_artist_top_songs`, `search_dj_music`, `get_dj_history`,
  `get_workshop_status` and the rest of that connector). A finding is a name a skill or prompt
  tells Claude to **call** that exists nowhere: gone, renamed or misspelt.
- **Apps with no skill.** An app with no skill is fine when it has no chat flow: a screen-only
  app (Timer, Games), a hardware or desktop app run elsewhere (Workshop, Switchboard), or an app
  not built yet (Arnold, Monty Don, Sports, while they are ideas). Name it only when chats about
  it are happening (activity or inbox items routed to it) with no skill to guide them.
- **Tables no tool touches.** Many are read by the app's screens directly, not through a tool
  (push subscriptions, notification steps): that is not drift. A finding is a table nothing
  reads at all: no tool, no screen you know of, no trigger. Say "may be unused" and let Alex
  decide; never propose dropping it.
- **The note.** As for the nightly note: the plan's `instructions`, plain short lines,
  most important first, never a softened or invented count.
