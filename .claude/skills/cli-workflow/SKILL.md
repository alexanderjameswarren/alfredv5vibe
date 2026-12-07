---
name: "cli-workflow"
description: "Runs both halves of the CLI loop for Alex's personal projects. Use it to write CLI prompts (each starts with a \"Run tag:\" line and a \"Window:\" line) whenever he asks for CLI instructions or is ready to implement, in React or Python projects, including worktree work (gitnewtree, gitcom, gitsync, gitpush, file and database claims). Also load it before suggesting CLI work in any thread: that work starts as its own project, in a worktree. Use it, more often, whenever CLI output comes back: he sends just \"cli\", says the CLI responded in any wording (fetch the report with get_recent_clips by run tag or project code), or pastes CLI output. Assume he has not read it. Use it whenever he asks how to commit, sync, push, checkpoint or finish — every git instruction is a numbered step naming where to run it, then the one-line command. Every command, path, setting value and paste-in prompt in to-dos and testing goes in its own copy box, never inline."
---

# CLI Workflow

Skill version: 2026-12-03a (a build thread in a hub Project closes only its own thread, when the hub says so)

This skill helps transition from planning sessions in claude.ai to execution in CLI by generating properly formatted instruction sets.

## The copy-box rule (applies to every reply this skill produces)

Alex copies with a mouse. Text inside a sentence, or inside backticks in a
sentence, is hard to select cleanly. So **anything he has to type, paste, run,
open, search for, or set goes in its own fenced code block**, one string per
block, so each one gets its own copy button. That includes:

- shell commands (PowerShell, bash, git, npm)
- file and folder paths, including ones with `%APPDATA%` or `~`
- setting lines and values he types into a file (for example a line like
  `touchmode=main`)
- text he pastes into a CLI session or a new Claude thread — including "ask it
  to run X", which becomes a paste-ready block
- SQL, URLs, environment variables, find-and-replace strings
- recovery or undo commands ("if this goes wrong, run …")

This holds in the to-dos, the testing steps, setup and manual prerequisites,
answers to questions, and anywhere else. The prose around a block says what to
do with it; the block holds only the literal text. Expected results go on a
separate line after the block, never inside it. See Rule 3b and the
before-sending check for the details.

**Copy boxes are only for text he must paste or type.** Text he only reads (a
proposal a tool returned, a summary, the wording a screen should show) goes in a
plain quote (`>`), not a copy box. A reply word he must send ("yes", "approve")
is something he types, so it gets its own copy box.

**Links he clicks (a SQL link, Send to CLI) are labelled markdown links
on their own line**: never in a copy box and never a bare URL.

**A link's label and its step say what the click does.** "Approve" appears only when the click is Alex approving something (the tile shows red). A SQL link whose kind needs no approval, such as a test run, is labelled "Run SQL" (or "Run SQL test"), and its step says run, not approve.

## The step format

Every instruction this skill gives Alex — to-dos, set up, testing, git
commands, closeout — uses this one format, so no action gets buried in prose or
in a table. It sits on top of the copy-box rule; it does not replace it.

- **Every action he takes is a numbered step.** Nothing he must do sits in
  prose above, between or after the steps.
- **When prose comes before the numbered steps**, put a bold
  **Instructions:** heading on its own line before step 1, so the steps are
  easy to find.
- **In to-dos, set up, git commands and closeout, one action is one step.**
  Copying from a file and pasting it into claude.ai is one step, not two;
  approving an inbox item and then adding it to a group are two steps.
  **Testing is numbered by test, not by click** (Rule 3).
- **A decision he must make is its own numbered step**, with each possible
  answer in its own copy box. Never fold a decision into another step's
  Feedback line.
- **Name claude.ai settings by the label he sees** (for example Settings,
  Connectors). When unsure of the exact label or path, say so rather than guess.
- **The step line** is the number in bold (**1.**), then the location, a colon,
  then the action. Only the number is bold.
- **The location is always stated and exact.** Use one of: "Worktree
  terminal", "Worktree CLI", "Worktree VS Code window", "**MAIN** terminal",
  "**MAIN** CLI", "**MAIN** VS Code window", "**START NEW CLAUDE AI THREAD**",
  "**PASTE INTO THE CLAUDE THREAD**", "**CLAUDE THREAD**", "This chat", "Supabase SQL editor",
  "Chrome", "Switchboard", "Text editor". MAIN and the CLAUDE THREAD
  locations are always in bold capitals, because they are the locations that
  differ from where he would normally be. The first step in a new thread says
  START NEW CLAUDE AI THREAD; a paste into any other thread says **PASTE INTO THE CLAUDE THREAD:** then the thread's name and code, for example "**PASTE INTO THE CLAUDE THREAD:** data runs sb3_dataruns-t8m" (a test thread with no code: "the thread started in step 1"). Any other action in a thread, such as renaming it, says **CLAUDE THREAD** and its name and code. Every other location is plain text. For a worktree, name it when more
  than one is open. In repos other than alfred-v5, a location is named by its
  folder (for example "Terminal at C:\Users\Alex\projects\team-impact"), not
  "MAIN".
- **Under the step line comes the copy box**, if there is one. **A terminal copy
  box is a single line**: several PowerShell commands are chained with
  semicolons, never put on separate lines. **After any install, the PATH reload
  goes at the start of the next command's copy box.** **Any terminal step that
  must run in a particular folder starts its copy box with `Set-Location` to that
  folder's absolute path**, chained with a semicolon
  (`Set-Location "C:\Users\Alex\projects\actblue\common-defense"; sf org list`).
  Never "in your terminal at the X folder" with no command to get there. **A
  command that deletes or moves files starts with `Set-Location` to an absolute
  folder, or names every path absolutely**, so it can't act on whatever folder
  the terminal happens to be in.
- **A Chrome extension reload goes in the same step as the reinstall** that
  copies the new version in, with an Expected line naming the new version (for
  example "Expected: chrome://extensions shows Alfred's Clipboard 1.2.11").
  Reloaded before the reinstall, Chrome keeps the old version; split into two
  steps, the reload gets skipped. **Chrome loads the installed copy, so every
  extension change needs the reinstall, even when the CLI's report says "no
  reinstall needed".**
- **Then an "Expected:" line**, only when there is something specific to see.
  **Every terminal step has one**, so a command that fails silently shows.
  It describes what Alex will see on screen, in order ("the tile turns green and
  says Git done, then the chat shows a line ending in done"), never an internal
  code alone ("status succeeded"). **Any condition the test depends on is stated
  up front**, before the actions: "this needs a worktree with nothing to merge".
- **Then a "Feedback:" line**, only when he must send something back. Use
  "screenshot" when the result is visual and "pass or fail" when it is a
  behavior. For SQL, name where the answer appears: "paste the result cell in
  the Results grid", "paste the red error line in the Results panel", or "paste
  the line in the Messages tab". Leave the line off entirely when nothing is
  needed.
- **A "Why:" line** only for an unusual or risky step, such as a checkpoint
  that merges specific files into main. Never for routine steps: finish, push,
  sync, running a migration, renaming the chat.
- **A horizontal rule (---) between steps.**
- **No checkboxes** (they are static and misleading), **no tables**, no closing
  line telling him to reply with results, and no preview of what comes next.
  The reply ends at the last step.
- **Instructions must be accurate about what actually happens.** Never add a
  step out of caution. Example: closing a worktree's VS Code window ends the
  Claude session running in its terminal, so there is no separate "exit the
  Claude session" step.
- **Timed actions stay in one step.** When an action brings up something that
  disappears after a few seconds, such as an Undo button, the follow-up goes in
  the same step as the action that triggered it: "remove the Elise tag, then
  tap Undo before it disappears". The Expected line covers both. Split into
  separate steps, the Undo is gone before he reaches the second step. This is
  the one exception to one action per step in to-dos.

### Check before you write a step

A step that names something that does not exist, or hides a second action, is
the most common way a step goes wrong. Before sending any step:

- **Everything a step names comes from this same reply.** Every link, tile,
  button and prompt is taken from a tool call or a template read in the reply
  that gives the step, never from memory or an earlier reply. Call
  `queue_switchboard_git` first and give the link it returns; never write an
  approve link with a placeholder (`/approve/PENDING`). Name a tile or button
  only once it exists. After a long chat has been compacted, read the prompt
  template again before writing a prompt, so its closing Run tag line is not lost.
- **One action per numbered step** in to-dos, set up, git and closeout. Never a
  second action in the prose beside a copy box: if the step also needs a reload,
  a click or a check, it is its own step (the Chrome reload and the Undo button
  are the two named exceptions above).
- **A visual rule is stated back before it is built**, as "you will see X when
  Y", with every case, so Alex can correct the rule rather than the screen.
- **Red marks only a real approval** (something Alex must approve). No green
  markers and no red/green pairs: red or nothing.
- **Anything Alex must not act on says so first, in bold capitals: DON'T RUN**
  (or **DON'T CLICK**), then why. A link, button or command he should skip never
  looks like the ones he should use.

Example:

````
**1.** Worktree VS Code window: close the email_capture_fix-r2w VS Code window.

---

**2.** **MAIN** terminal: run
```
gitpush email_capture_fix-r2w finish
```
Expected: the worktree is removed. If it reports uncommitted changes, paste the output here before answering y.

---

**3.** This chat: rename it to
```
email_capture_fix-r2w Email capture follow-up
```
````

**Run tag numbers.** A new step always gets the next `s<number>`. A letter
(`s18b`) is only for a follow-up within the same step, never for a new one.

## When to Use This Skill

- User asks for "CLI instructions" or "Claude CLI prompt"
- User wants to execute planned code changes via Claude CLI
- User says something like "ready to implement this" or "let's build this"
- Planning conversation is complete and user needs execution guidance
- Claude, in any thread (a SAM chat, a money chat, anywhere), is about to suggest
  CLI work: a script, SQL, a data fix or a code change. The suggestion starts a
  project (see "CLI work Claude suggests is a project" under "Starting a new
  project")

## Run tags: matching a CLI report to the thread that asked for it

Alex often has two or three CLI sessions running at once, each driven by a
different claude.ai thread. Every report comes back through the same Alfred
clipboard, so each thread needs a way to pick up its own report and nobody
else's. That is the run tag.

**Every CLI prompt this skill generates starts with a run tag line, as its
very first line, and ends with the same line repeated as its last line, inside
the prompt block.** Nothing follows the block but its Send link (see "The Send
link"). Switchboard
reads the tag from the bottom of Claude's reply, and the prompt guard reads the
first `Run tag:` line, so the two must be identical. **The shape is exact:**

```
Run tag: <project-code>-s<step number>-<4 random lowercase letters or digits>
```

```
Run tag: rem-k4q-s1-t6v2
Run tag: parallel_threads-k4q-s1-t6v2
```

Four parts, three hyphens between them, and **a machine parses this** — the
alfred-v5 prompt guard reads the project code out of it to decide whether the
prompt is in the right window. A tag it cannot parse is **blocked**, not waved
through.

- `<project-code>` is `<project>-<thread code>`: a name for the work then THIS
  conversation's own three lowercase letters or digits, made up the first time
  this thread issues a prompt and then never changed. **The name can be a
  readable snake_case phrase** — `parallel_threads`, `job_search`,
  `inbox_triage` — as well as the short forms (`rem`, `clip`, `ken`, `sam`,
  `dj`, `jobs`). Prefer whichever a stranger would understand in six months.
  See "The project code" below — it does more work than the rest of the tag put
  together.
- **`s<step number>`** — the letter `s`, then digits. `s1`, `s2`, `s10`. A
  follow-up *within* a step adds a letter: `s3b`, `s3c`. Nothing else goes here.
- **4 random lowercase letters or digits**, so two prompts for the same step
  never share a tag. Make them up; they mean nothing.
- Lowercase letters, digits, hyphens and underscores throughout, at most 40
  characters. Anything else is refused by the push script, not corrected.
  **Underscores belong inside the project name only** — the three separators
  between name, step and suffix are always hyphens.

**Numbering.** The plan prompt is `s1`. Confirm-and-claim is `s2`. Every prompt
after that increments: `s3`, `s4`, `s5`. A correction or follow-up inside a step
that is already underway keeps the number and adds a letter — `s3b` follows `s3`.

| | |
|---|---|
| ✅ `rem-k4q-s1-t6v2` | the plan prompt |
| ✅ `rem-k4q-s2-9xqm` | confirm and claim |
| ✅ `rem-k4q-s10-b7zz` | tenth step, two digits |
| ✅ `rem-k4q-s3b-k2np` | a follow-up within step 3 |
| ✅ `parallel_threads-k4q-s5-f2mz` | a readable snake_case project name |
| ✅ `job_search-ax4-s2-9xqm` | underscore inside the name, hyphens between the parts |
| ❌ `rem-k4q-plan-t6v2` | "plan" is not a step segment — this is the one that got through |
| ❌ `rem-k4q-step1-t6v2` | it is `s1`, not `step1` |
| ❌ `rem-k4q-fix-t6v2` | `fix` is not a step either; use `s3b` |
| ❌ `rem-k4q-s1` | no random suffix |
| ❌ `rem-k4q-s1-t6v` | suffix must be exactly 4 characters |
| ❌ `rem-k4q-S1-T6V2` | lowercase only |
| ❌ `rem-k4q-s1_b-t6v2` | the underscore belongs in the NAME, not the step |
| ❌ `rem_k4q_s1_t6v2` | underscores instead of the three separators |

- **A new prompt gets a new tag**, even when it continues the same work — only
  the project code carries over. The full tag identifies one prompt and its
  messages; the project code identifies the project.

**Why the thread code earns its place.** An exact tag fetches the messages from
one prompt. The thread code is what lets this conversation fetch *everything it
has ever been told*: `get_recent_clips` takes a `run_tag_prefix`, so
`jobs-ax4` returns every report from this thread, oldest to newest, across every
step. That is the difference between "what did the CLI say about step 10" and
"remind me what has happened in this conversation" — worth having when a thread
is picked up days later, or when a report was read and then forgotten.

So: `run_tag` for one prompt's messages, `run_tag_prefix` for the whole thread.

**Old tags still fetch, but are not a format to copy.** Tags already issued in
the older `<project>-<step>-<random>` form (`clip-7b-q4m2`, `jobs-s9-t2v6`) still
match exactly in `get_recent_clips` and still fetch their reports, so do not go
back and re-tag anything. But **do not write a new one in that shape**: it has no
parseable step segment, so the alfred-v5 prompt guard blocks it.

- Remember the tag of the most recent prompt you issued in this thread. That is
  the tag you look for when the report comes back — and remember the thread code,
  which is how you find all of them.

**EVERY prompt gets a tag — including the short ones.** "Confirmed, go ahead",
"yes, claim it", "no drift" all get a `Run tag:` line, for the same reason the
long ones do: alfred-v5 blocks a prompt whose tag belongs to a different window,
and it can only do that if there is a tag.

### Nothing travels by hand

- **Every message meant for the CLI, even a one-line answer, is a tagged prompt
  this skill writes, with a Send link**, never a bare reply he types. A mid-step
  confirmation or answer takes a letter step: `s18c` after `s18b`.
- **CLI output comes back through `get_recent_clips` by run tag**, never pasted.
  If the clip is missing, say so and wait; do not ask him to paste it.
- **A changed skill is offered from main**, after its checkpoint, with the
  `propose_skills` tool: a skill update card, kind `improvement`, carrying the
  complete file from main with its version line at the top ("Skill version:
  2026-10-30"). Never as a file to paste, and never copied out of a worktree.
- **A changed scheduled-task prompt is updated by Claude**, not pasted by Alex
  (see "Changing a scheduled task's prompt").

### One prompt at a time

**Never write a new CLI prompt while a prompt you issued in this thread has a
report you have not yet read and processed.** Design changes discussed in the
meantime wait, and go into the prompt written after that report. Two prompts in
flight means the second is written against a state the first is still changing,
and Switchboard can only show one tag per project as waiting.

**Never write a CLI prompt while that CLI is running.** Agree the change in words,
and write the prompt after its report. The Send link would be refused anyway.

**Never write a CLI prompt in a reply that is waiting on something from Alex** —
SQL results, a test outcome, a git command's result, an answer to a question.
Ask for the thing, end the reply, and write the prompt only after the answer
comes back. A prompt written before the answer assumes the answer, and he will
paste it whatever the answer turns out to be.

**Never write a CLI prompt while waiting on another thread.** When threads talk to each other, this thread is waiting if it sent a message marked "Response required" that hasn't been answered, or has been told a reply or note is coming. While it waits, a reply that answers a message does only that: it answers, gives Alex the message to pass on, and ends, with no prompt. The prompt comes in a later reply, once nothing it is waiting on could change it. A prompt written mid-loop goes stale at the next answer, and Alex ends up with a fresh prompt after every message.

**Owing an answer is different.** When this thread received a "Response required" message and the answer needs the CLI (a bug to find, a fix to make), it may write that prompt, as long as it isn't also waiting on another thread. Its reply says the answer will follow that step, and gives no message to pass on until the report is in.

**Never put more than one CLI prompt in a reply.** One reply, at most one
prompt, and it is the last thing in the reply (next section).

### A prompt and its Send link are always the last thing in the reply

**A reply that contains a CLI prompt ends with the prompt block and, directly
under it, its Send link.** Nothing comes after the link: no git commands, no
"once it reports back, run...", no closeout steps. Anything Alex needs to know
or do before sending goes above the prompt.

Why: the CLI's report might flag a problem, and instructions written before
the report would have him push or finish over it. It also leaves the report
sitting unread in the Alfred inbox, because the thread never asked for it.

**A reply with a git link or git step carries no prompt at all** ("Git by link").
The prompt waits for the next reply, after the result. The one exception is a
chained link ("Chained links" under Git by link): its prompt block comes first
and the chain link sits directly under it, last in the reply, in place of the
Send link.

**Any approve link (git, SQL, chain) ends the reply.** Steps that follow it, such
as a reinstall, wait for the next reply, after its result.

**A reply with an approve link has no other step that asks Alex to paste anything
back** (a Job ID, a count, terminal output). The link's result line posts into the
chat by itself, and it can't post while he is typing in the chat box. A step that
needs a paste-back goes in its own reply, before or after the link's reply, never
alongside it.

**A prompt offered again is repeated whole**: the full prompt block, with its Send
link directly under it, in the same reply. A Send link on its own, pointing at an
earlier reply's prompt, can't be sent by the extension.

### The Send link

Alfred base: https://alfredv5vibe.vercel.app

This line is the only place the address appears in this rule; `<base>` below
means it. If Alfred moves, change this line.

**A link to an Alfred record is always `<base>/<id>`**, never a page-specific path
such as `/inbox/detail/` or `/groups/detail/`. A record that doesn't open that way
is filed as a bug, not worked around with a longer path. Approve links from
`issue_switchboard_link` are the exception and stay whole ("SQL goes through the
queue").

- **Every reply carrying a CLI prompt ends with this markdown link**, on its own
  line directly under the prompt block, nothing after it:

  ```
  [Send to CLI](<base>/send/<run tag>)
  ```

  For example `[Send to CLI](<base>/send/claims-wq7-s8-k6tr)`, with the prompt's
  exact run tag.
- **The step that hands him the prompt** says to click the link and to paste
  only on a refusal: "**N.** Worktree CLI: click Send to CLI under the prompt
  below. Paste the prompt into the claims-wq7 window only if its Switchboard
  tile shows a refusal." The step names the window as usual.
- **Only the link in the latest reply carrying a prompt sends.** A link in an
  older reply is refused, and so is a second click on the same one. On the phone,
  or in a browser without the Alfred extension, the link opens an Alfred page that
  says to send it from the desktop; nothing is sent.
- **The Switchboard tile does not send.** It only shows that a prompt is waiting,
  and shows a refusal when a send fails.
- A prompt Alex should not send gets no Send link, just as it gets no `Run tag:`
  line.

### Before you send a CLI prompt

Check each of these, every time:

- **The header is Run tag, then Window, then Task** (the project task id, when the
  hub has given one, for example `Task: 4.dr3`). Nothing else goes between them;
  the Switchboard helper refuses any other order.
- **The scope block is read again from the progress file**, never written from
  memory, and after a compaction above all. It names every file the step touches,
  the numbered migration file included.
- **Deploy names are comma-separated**, and the SQL line names every table the
  step touches.
- **Every git or approval link the reply names was queued in this reply**, before
  any text names it, and sits last, under the prompt.
- **A build prompt carries the line** "Wait for the review subagent's full report
  before pushing yours." The review subagent is a fresh read-only Agent with the
  cold review checklist, not /code-review, whose output format can change.
- **This thread isn't waiting on another thread** for anything that could change
  the prompt (see "One prompt at a time").

### Every prompt declares its scope and its estimated run

**Every CLI prompt carries a scope block right after the `Window:` line (and the
`Task:` line, when there is one), then an `Estimated run:` line.** Short follow-ups
(`s3b`) too.

```
Run tag: claims-wq7-s8-k6tr
Window: the claims-wq7 worktree

Scope of this step:
- create: <paths or folders> | nothing
- update: <paths or folders> | nothing
- delete: <paths> | nothing
- deploy: <function names, Salesforce components> | nothing
- SQL: <tables> | none
Estimated run: 12m
```

- **A machine reads this.** In alfred-v5 the prompt hook records the block and the
  plan guard refuses anything outside it: an undeclared create, update or delete, a
  deploy not listed, SQL naming a table not listed. A tagged prompt with **no**
  block lets nothing change at all. Keep the labels and the `- key:` lines exactly
  as shown; a folder entry ends in `/` and covers everything under it.
- **List everything the step will touch**, including test files and any spec doc
  it updates. The project's progress file is implied.
- **Paths are written out, one form or the other**: comma-separated on the key's
  line (`- update: src/a.js, src/a.test.js`), or one per line under the key as
  `  - path`. Never "src/a.js and its test": the guard matches paths, not words.
- **Deploy entries are names only**: function names or Salesforce component
  names, comma-separated, nothing else on the line before or between them. Any
  note goes in brackets after the list:
  `- deploy: actblue_DataTriggerHandler, actblue_DataTriggerHandlerTest (sandbox actblue only)`.
  Never prose such as "sandbox actblue only: ...": the guard reads the whole
  entry as one name.
- **A step that writes a `_pending_` migration declares under SQL every table the
  file creates, alters or grants on**, even though nothing runs yet. The plan guard
  counts the tables any written SQL file touches; "SQL: none" got a drafting step
  refused.
- **No placeholders.** Never write `<NNN>` or any placeholder in a file name: the
  plan guard matches names literally. At the numbering step, declare the exact
  numbered file; if its number isn't known when the prompt is written, have the CLI
  number first and declare the exact file in a letter follow-up (`s3b`).
- **Widening the scope** is a new tagged follow-up prompt (`s8b`) with the wider
  block. An untagged reply cannot widen it. When the CLI reports "PLAN GUARD",
  say what it wanted and write that follow-up only if Alex agrees.
- **The estimate** comes from the project's past steps: the progress file's timing
  log and the last reports' "Estimate vs actual". Write it as `12m` or `2m30s`.

**Start from the last report's "Next step's scope".** Every report ends with the
next step's proposed block. The prompt's block starts from it, and the reply says
where the prompt's block differs and why. With no such report (the first prompt of
a project), build it from the plan.

**Every reply that carries a prompt starts with a plain summary of its scope**,
in words, before anything else: what it will create, change, delete and deploy,
which tables its SQL touches, and the estimate. For example: "This step changes
the clip script, its tests and the skill; creates nothing; deletes nothing; no
deploy or SQL; about 15 minutes. It matches the last report's proposal." **Alex
sending the prompt is his approval of that scope**, so the summary is what he is
agreeing to and must not leave anything out.

### Closing out a project

**A build thread in a hub Project closes only its own thread.** When a Project
has a hub (a design or diagnosis thread coordinating build threads), a build
thread never closes the Project. It never records `kind: "final"`, never closes
or tells Alex to close the Project group, never marks a portfolio slice done, and
never logs a phase's shipped row. When its work is done it reports to the hub and
waits. It closes only when the hub tells it to, and then closes only itself: the
gitpush Finish link for its own worktree, then the chat rename to "Done" with its
code. Threads almost always close at the end of a phase, since the next phase
starts in a fresh chat. The hub alone decides whether a phase or the Project
closes: it records the estimate correction, logs the phase's shipped row, updates
the slice, and gives Alex the final instructions, including whether the Project
group stays open. A thread unsure whether its Project has a hub asks, rather than
choosing. The rest of this section is for single-thread Projects and for the hub.

Closeout comes only **after the final CLI report has been fetched, read and
its inbox item archived**, in its own reply with no prompt in it. Before
writing it, call `record_project_estimate` `kind: "final"` with a one-line
`reason` (leave `estimate` out to use `steps_used`); the group must still be open.

At the same time, if the project has a portfolio slice (1c in "Starting a new
project"), call `update_portfolio_slice` with `status: "done"` for it, and say so
in one line.

**A phase closeout, where the group stays open** (step 3 of the second reply, below): do not call
`record_project_estimate` `kind: "final"`. A Project has one final, recorded only
when its last slice finishes and the group closes. Instead, since no group close
writes it, log the phase as shipped yourself: `log_activity` with
`kind: "shipped"`, `source: "cli"`, the group's `group_id`, and a `title` and
`source_ref` that name the project code and the phase, for example
"overwatch-q4n phase 8". That label keeps the final group close, later, from
looking like a duplicate in the weekly review. The slice is still marked done. Suggest a portfolio plan review, in one line, only when what comes
next may have changed: the work ended up different from the slice's phases text,
the plan's `notes_for_next_review` mention this work, or the next planned slice in
that lane depends on it. Otherwise say nothing about a review.

**Finish is one gitpush finish link, with no "close the window" step.** The
closeout takes two replies.

**The first reply** holds only the Finish link: `queue_switchboard_git` with the
code and gitpush mode `finish`, plus its message.
- For a worktree, the link **closes that worktree's VS Code window itself** before
  it finishes (which also ends the Claude session in it), so no step asks Alex to.
- Every push builds the app first, as Vercel does, when it carries app files
  (src/, public/, package.json). A failed build pushes nothing and says how to
  rerun.
- As with every git link, the reply ends there.

**The second reply** comes after the `git <id> done` line has been read. It is a
list of steps in the step format, in this order:

1. This chat: rename it — the same name with "Not done" removed.
2. Switchboard: check it is clear — the project's tile is gone, and for main,
   the bar reads `main: free`, with no claims left under the project code.
3. Alfred app: close the project's Project group as **Completed**. That close
   writes the project's `shipped` row in Overwatch's activity log by itself, so do
   not also call `log_activity` for it. Name the group exactly as it appears in the
   app (plain words, no project code: "Starting a new project", 1a).
   **If the group still has other slices that are planned or paused**, this step
   instead tells Alex to leave the group open, not close it as Completed, because
   the later phases still belong to it. That is a phase closeout (above): no
   final estimate, and Claude logs the phase's shipped row.

For a worktree, the second reply looks like this:

````
**1.** This chat: rename it to
```
rem-j7p Reminders
```

---

**2.** Switchboard: check the rem-j7p tile is gone.
Expected: no tile and no claims under rem-j7p.

---

**3.** Alfred app: open the group "Reminders" and close it as Completed.
Expected: the group shows as closed; Overwatch logs it as shipped.
````

For main, the link runs `gitpush main finish`, and step 2 checks the bar reads
`main: free`. Step 3, closing the Project group, applies to both.

**The terminal fallback**, used only when the link can't be (the tool refuses,
or the helper isn't running), is the one place a window-close step remains. It
has two steps in the first reply:
1. Worktree VS Code window: close it. gitpush Finish refuses with "Close the
   <code> VS Code window first, then run this again. Nothing was changed." while
   anything still has the worktree folder open.
2. **MAIN** terminal: the `gitpush <code> finish` command.

`--skip-build` skips the build, for emergencies only.

If the last report raised anything, deal with it first. Closeout waits.

### Changing a skill

Skills live in the repo at `.claude/skills/<name>/SKILL.md`. To change one,
have the CLI edit that file. Never hand him a zip. The CLI adds or bumps the
version line under the skill's title ("Skill version: 2026-10-30").

Once the change has landed in main (a checkpoint), Claude offers it with the
`propose_skills` tool: a skill update card, kind `improvement`, with the
complete file from main and its version line. Never as a file to paste, never
from a worktree and never as a fragment ("Nothing travels by hand", above).

### Changing a scheduled task's prompt

A scheduled task (the Overwatch nightly and weekly, the DJ and Drive Mix tasks)
runs the text saved in the task, not the repo's file. When a task's prompt file
changes in main, **Claude updates the task itself**: `update_trigger` with the
text below the file's "THE PROMPT" line, then reads the task back and checks the
saved prompt matches, PROMPT VERSION included. Alex only approves the update.
Never ask him to paste a prompt into a task.

### Friction: log it, and don't fix it yet

When Alex misses or misreads an instruction, says a format or flow is not working,
or has to correct how something was presented, call `log_friction` straight away,
without asking:
- `what_happened`: what happened, in plain words, with the step it happened at.
- `process`: `cli_testing_steps`, `cli_prompt`, `todos`, `closeout`, `inbox`,
  `other`, or `skill:<name>` when one skill's rule caused it.
- `project_code`: this project's code.
- `suggested_fix`: only when one is obvious.

Mention it in one line in the reply ("Logged as friction: the copy box hid step
1"). **Do not change this skill's rules because of one entry.** Fixes wait for a
pattern: Overwatch's weekly job proposes one when a process has
`friction_trigger_count` open entries within `friction_window_days` days (both in
Overwatch's plan settings).

### Reading Alex and the record right

- **When Alex's words and the option he picked disagree, ask which he means**
  before acting on either.
- **When a result line arrives after a stall, ask whether he tapped or clicked
  anything** before drawing conclusions or messaging another thread.
- **State a limit's reason as its owner gives it** before building rules around
  it; when no reason is given, ask.
- **Before saying a link will run, check the run's state** with
  `get_switchboard_run`; never promise a pickup on someone else's unchecked
  reading.

### The project code

`<project>-<thread code>` together — everything before the step segment — is the
**project code**: `claims-wq7-s8-k6tr` → `claims-wq7`. It is the one part of the
tag that never changes for the life of a project, and in alfred-v5 it does real
work:

- it names the worktree folder `.claude/worktrees/parallel_threads`,
- which makes it the claims **owner** for every file that thread claims,
- and a `UserPromptSubmit` hook blocks any prompt whose project code does not
  match the window it was pasted into — **and blocks any tag it cannot read the
  project code out of**, which is why the step segment has to be `s<number>` and
  nothing else.

**Choosing one.** Pick it once, in the first prompt of a project, and never
change it: `<project>` names the work and `<thread code>` is this conversation's
three characters. The name can be short (`claims`, `ken`, `sam`, `dj`, `jobs`,
`inbox`) or a readable snake_case phrase (`parallel_threads`, `job_search`) —
**prefer the readable one**, because this string names the worktree folder and
every claim that thread holds, and it is what you will be reading in
`claims.cmd status` six months from now. It must be lower case letters, digits,
hyphens and underscores. If the same project is picked
up in a new claude.ai thread later, keep the *original* project code — the
worktree and its claims are named after it, and a new thread code would strand
them.

In the Alfred repo (alfred-v5), the `CLAUDE.md` rule makes the CLI push its
closing message to the clipboard with `clip.cmd --tag <tag>` EVERY
TIME it hands the turn back — finishing, waiting for something to be run or
verified, or asking a question — so the prompt only needs the tag line. Expect
several messages under one tag for a task that stops more than once. For a repo that does
not have `clip.cmd` and that rule, add this line to the prompt after the
tag: "When you finish, print your full report; Alex will paste it back." The
return leg then works from the pasted text as before.

Switchboard's commands are `claims.cmd` and `clip.cmd`, never plain `clip`.

## alfred-v5: windows, worktrees and claims

**This section applies to alfred-v5 only.** Other repos have no claims system;
skip it there.

Alfred runs several CLI threads at once, each in its own git worktree and its own
VS Code window, sharing one claims file. A thread claims the files it will touch,
and the guard hook refuses to let it edit anything it has not claimed — so a
prompt that skips the claim step does not go slowly wrong, it stops.

### Say which window, every time

**Every prompt names the window it goes in**, on the line after the run tag:

```
Run tag: claims-wq7-s8-k6tr
Window: the claims-wq7 worktree
```

or

```
Run tag: jobs-ax4-s3-p1m9
Window: the main checkout
```

This is not a courtesy. Alfred blocks a prompt whose project code does not match
the window, so a prompt pasted into the wrong one never reaches Claude — but Alex
still has to know where it *should* go, and he is reading this in a claude.ai
thread with several windows open.

Work in a worktree, always, however small the job ("Starting a new project",
step 2). The main checkout is used only when Alex asks for it.

### Starting a new project

**One Project group per piece of work.** One group means one project code, one
estimate, one closeout and one shipped row. A portfolio lane holds many slices; a
Project group is not a lane. A batch Project is only for small fixes done together
in one CLI session under one code. So Claude suggests a separate Project group for
each new piece of work, rather than adding items to a standing catch-all Project
such as one named "Fast track".

**CLI work Claude suggests is a project.** When Claude, in any thread, suggests
the CLI for a job, even a one-prompt fix or a data script, the job follows this
section in full: a project code and chat name, its own Project group, the
portfolio slice check, a worktree, and the read-only plan prompt, then closeout.
The cost is a few minutes, and the work then lands in Alex's step counts,
Overwatch and Switchboard like everything else. A related Project is not a reason
to fold the job into it: a data fix to one song is not part of the song map
build, even when it is that build's first real case. Name the related Project in
the new one's overview item instead.

**A later phase of a multi-phase project** (Switchboard 2.0 Phase 2 after Phase 1)
reuses the existing Project group and keeps its original project code, just as a
project picked up in a new thread does ("The project code", above). A group holds
one `project_code`, so a new code would overwrite it and split the step counts and
the estimate history. Step 1a creates no new group for it, and the new phase's
scope is recorded with `record_project_estimate` `kind: "scope_increase"`, with
`steps_added` and a one-line `reason`, not as a new initial estimate.

In this order:

1. **Project code and chat name.** Claude picks the project code (a later phase
   keeps the original one), and tells Alex
   what to rename this claude.ai chat to: **"Not done", then the project code and
   a few words**, e.g. "Not done overwatch-q4n Overwatch". The name must contain
   the project code, because that is how Switchboard finds the chat's Chrome
   window. Closeout's rename removes "Not done". Alex renames it; Claude cannot.
1a. **The Project group and its plan.** A later phase skips this step: its group
   and plan already exist, and Claude only updates `where_now` and `next_step`.
   No tool creates groups, so this is a step for
   Alex: in the Alfred app, create a group of type Project named in plain words
   (e.g. "Overwatch"; no code needed, since the code lives in the plan's
   `project_code`), then set it to
   **Active**: a new group starts as Someday, and Overwatch counts only active
   Projects. Then Claude calls
   `update_project_plan` with that group's id (from `get_project_plans`,
   `status: "all"`), the `project_code`, a `target_date` if Alex has one,
   `where_now: "Planning"` and the `next_step`. The estimate is not set here: it
   comes from the plan report (next section). Overwatch counts steps from run tags under the project code, so the
   code must match exactly.
1b. **What the group holds.** Every Project group holds at least one item or intention;
   Overwatch's nightly note lists the empty ones. Claude looks for existing ones that belong
   to the project, with `search_items` (`query`) and `get_intents` (`search_text`), and
   suggests adding each to the group, with its link
   (`https://alfredv5vibe.vercel.app/<id>`). Alex adds them in the app. If none exist,
   Claude pushes an overview item to the inbox for Alex to file and attach:
   `create_inbox_item` with `suggest_item: true`, `suggested_item_text` (the project's
   name), `suggested_item_description` (what it is for and how it will be done, a few
   lines), `suggested_item_elements` (the phases or main parts), `suggested_context_id`
   (the project's context) and `source_app` when the app is known.
   **Suggest only tags the app accepts:** lowercase, spaces between words, no
   punctuation (`whole foods`, not `Whole_Foods`).
1c. **The portfolio slice.** Claude calls `get_portfolios`, then `get_portfolio_plan`
   for each portfolio with an active plan, and finds the slices whose `group_id` is
   this project's Project group.
   - **None:** do nothing and say nothing.
   - **One:** call `update_portfolio_slice` with `status: "in_progress"` (skip it if
     the slice already is), and say so in one line in the reply, naming the lane and
     the slice's phases text.
   - **Several** (Switchboard 2.0 has Phase 1, Phase 2 and Phase 3 slices, all on
     its one group): pick the one whose phases text matches the work this thread is
     starting, which for a later phase is that phase's slice. If unsure, ask,
     as a decision step with each slice's phases text as an answer in its own copy
     box.
   - **Another slice in the lane is in progress.** The tool allows at most one per
     lane and refuses the second. Say so in one line, name that slice, and ask, as a
     decision step, whether to pause it (`update_portfolio_slice` with
     `status: "paused"` and a one-line `paused_reason`) or leave this one planned.

   Remember the slice id; closeout marks it done.
2. **Always a worktree.** Every project gets its own worktree, however small the
   job. Claude never offers the main checkout; main is used only when Alex asks
   for it.
3. **Worktree.** For a worktree project, the `gitnewtree <project-code>` step.
4. **Files.** Claude names every file it generates with the project code. Alex
   downloads the zip and drags the files into the new worktree's `docs\` folder
   in VS Code. Nothing is saved or committed in main first. The plan prompt
   lists those files and reads them from `docs\`, and the CLI claims them in
   the confirm step. If the CLI will write the spec and progress files itself,
   there is nothing to download.
5. **The read-only plan prompt** (next section).

Keep each project's claude.ai chat as the active tab in its own Chrome window, so
Switchboard can find it.

### A new project's first two prompts

**Prompt 1 is the plan, and it is read-only.** It must:

- list every file and folder the work will touch,
- list every database item it will need — `db:table:<name>`, `db:fn:<name>`,
  `db:deploy` — **each with the step that needs it**,
- run `claims.cmd check` on all of it,
- give a step estimate broken down by phase, with the total,
- report conflicts and warnings, change nothing, claim nothing, and stop.

When the plan report comes back, record its total with `record_project_estimate`
`kind: "initial"`, `cli_estimate` the CLI's figure, and a one-line `reason`. For
a later phase of an existing project, record it as `kind: "scope_increase"` with
`steps_added` instead: a Project has one initial estimate.

**Prompt 2 confirms and claims**, after Alex has read the plan: claim every file
and folder in one command, reserve each database item with its step, then start.

Do not fold these together. The whole value of the plan step is that Alex sees
what a thread intends to own *before* it owns it, and a plan that has already
claimed is not a plan. The exception is a change so small it touches one file
Alex has already named — then his instruction is the confirmation and the thread
claims that file and gets on with it.

**Claiming files no longer raises a permission prompt, so prompt 1 is the only
place Alex sees the list.** Only `claim db:deploy` and `cleanup <another thread>`
still interrupt him. He used to get several popups per project and approved them
without reading, which taught him not to read the one that mattered. Write the
plan prompt knowing its file list is the real approval, not a preview of one.

**A file another thread holds: send the prompt anyway.** Don't hold back a step
because a file in its scope is claimed elsewhere. Write the prompt to try the
claim anyway, so the block is recorded and the holder is told at its next turn;
to build what the free files allow; then to stop at the block and report it.
Never wait on a release that no claim has asked for: the holder can't know
anyone is waiting until a claim attempt says so.

### Alex's commands

The CLI never runs these. A prompt asks Alex to run one and then waits.

| Command | When |
|---|---|
| `gitnewtree <project-code>` | Starting work that needs its own worktree. Refuses until main is committed and pushed, so `gitpush` main → Push comes first. Say yes to `npm install` when the thread will run tests or a build; skip it for docs-only work. |
| `gitcom` | A local commit, part-way through. Commits only what this thread has claimed and has changed; asks about anything unclaimed. Releases nothing. |
| `gitsync` | Inside a worktree, to bring main in. **Always before a database step**, so the thread is looking at everything already live. |
| `gitpush` | From the main checkout's terminal (it always acts on the main checkout; Finish on a worktree must not run from inside it, so close that worktree's VS Code window first). Modes by checkout are in the next section. For **main**: Push (commit and push, keep the claims) / Finish (and release them) / Skip. For a **worktree**: Checkpoint (merge only named files, release the `db:` claims, worktree carries on) / Finish (merge everything, release every claim, remove the worktree) / Skip. Every mode builds the app before pushing when the push carries app files, and Finish refuses while the worktree folder is open (see "Closing out a project"). |

### Which gitpush mode belongs to which checkout

**The mode is set by the checkout, not by the kind of work.** Getting this wrong
cost three sessions of work in one day.

| checkout | modes it takes | run it from |
|---|---|---|
| main | **Push** (commit and push, keep the claims) or Finish (and release them) | the main checkout's terminal |
| a worktree | **Checkpoint** (commit the named paths, merge them into main and push; the worktree stays open) or **Finish** (merge everything into main, push, release every claim, remove the worktree) | Checkpoint: any terminal. Finish: **the main checkout's terminal**, with the worktree's VS Code window already closed |

- **Push on a worktree is refused.** `gitpush <worktree code> push` prints
  "Push is for the main checkout. <code> takes checkpoint or finish. Nothing was
  changed." and does nothing. The refusal is quiet and easy to miss — Alex can
  read it as a push that happened. Never write that command.
- **Checkpoint on main is refused** the same way: main takes Push or Finish.
- **Before suggesting a Checkpoint**, check what the worktree holds and say what
  it shows (see bind and unbind, below).
- **Checkpoint has nothing to do with database work.** It is simply how a
  worktree commits mid-project. The database step uses it because that is the
  mid-project moment that most needs a commit, not because it is a database mode.
- **Finish on a worktree runs from main, with that worktree's VS Code window
  closed first.** By link, the link closes it; in the terminal fallback, Alex
  does. Closing the window also ends the Claude session in its terminal. Finish cannot remove a worktree that a window is still open on —
  the merge and push succeed, the removal fails, and he is left running
  recovery commands.

gitpush always acts on the main checkout whichever terminal it starts in, so
"run it from" is about not sitting inside a worktree that Finish is removing.
Saying main's terminal for every gitpush is the simple, always-safe answer.

**Two more, for the main checkout's project code.** `claims.cmd bind <code>`
points main's window at a project and `claims.cmd unbind` clears it. Neither
touches a claim. They are the answer when main is still bound to a finished
project and a prompt for the next one is being blocked as the wrong window —
the guard's own message names them now.

**Before suggesting unbind or a Checkpoint, find out what main or the worktree
holds now**: its claims and uncommitted work, from `get_claim_blocks`, or
`claims.cmd status` and `git status` from Alex or the CLI. Say what it shows. If
main holds another project's unfinished work, say so and recommend a worktree
instead of unbind.

### Git by link

**gitcom, gitsync, gitnewtree and gitpush can run by link.** Claude queues one with
`queue_switchboard_git`, which returns an approval link. Alex clicks it, and the
desktop helper runs the command in that project's checkout, in a visible window.
The click is the yes: a command run by link never stops to ask, and where it
would have asked, it refuses and says why. The CLI still never runs any of them.

1. **Build the call from the same facts as the terminal command**: the project
   code, and a mode that matches the checkout (below). For a Checkpoint, give the
   exact paths, or `all: true`. **A gitnewtree names its repo**: the code has no
   worktree yet, so nothing else says which repo to branch. Fill in `repo` with
   the repo's absolute path, a repos.json key, e.g. `C:\Users\Alex\projects\alfred-v5`.
2. **In chat, show the headline and the link**, as a labelled markdown link on its
   own line with its URL whole. One link is live per project code; it lasts 30
   minutes.
3. **One git link per reply, never two, and the reply ends there.** A reply that
   gives Alex a git link or any git step carries no CLI prompt. The next link or
   prompt comes only in a reply after that link's result has arrived and been
   read: the `git <id> done` line, or his report.
4. **The result arrives by itself**: `git <action id> done`, `failed` or
   `cancelled` (see "What comes back in the chat"). Read it with
   `get_switchboard_run`, and report the summary's "Result:" line. For git,
   succeeded means completed, even when nothing changed.
5. **The terminal command is the fallback**: when the tool refuses, the helper
   isn't running, or Alex asks for it. Give it as a step, as below.

#### Chained links

A gitsync, or a gitpush checkpoint or push, can carry the next prompt:
`queue_switchboard_git` with `then_send` set to that prompt's run tag (it must
start with the same project code). One link then runs the git command, and only
if it succeeds the tile reads "Send git + prompt"; Alex's tap sends the prompt.

- **Use it when the next prompt does not depend on the git result** beyond it
  succeeding: a sync before a step, a checkpoint before the next build step.
- **Never chain the checkpoint that comes right after a test**: the test result
  decides what the next prompt says.
- **The reply ends with the prompt block, then the chain link directly under it**,
  with nothing after. The chain link replaces both the git link and the Send link.
  The step says to click it, approve, then tap the tile when it reads "Send git +
  prompt".
- **The result line is one of three**: `git <id> done; prompt sent`, `git <id>
  done; send not run: <reason>` (then repeat the prompt whole with a Send link),
  or `git <id> failed; send not run` (handle the failure; the prompt waits).
- In the chat, the link reads "Approving…" on click, "Sent ✓" once approved, then
  the result's words.

### Git commands are steps

**Every git instruction is a step in the step format** (top of this skill): the
location — which terminal — then the one-line command in its own copy box. No
tables. He is reading this through Alfred, deciding whether to run something
that can merge, push and trigger a deploy, so the location has to be exact.

**Database claims are mentioned only in a Why line, and only when they are not
the default for that mode.** Push and gitcom keep them; Checkpoint and Finish
release them. A Checkpoint run with `--keep-db` gets a Why line saying so; one
that releases them does not need one for that reason.

**The mode must match the checkout** (see "Which gitpush mode belongs to which
checkout" above). A worktree code takes only `checkpoint` or `finish`. `main`
takes only `push`, or `finish` when main's project is done. **Check the code and
the mode in the command against each other before writing it**: a worktree code
followed by `push` is refused by gitpush and does nothing.

Rules for the command: **one line, every answer given as a parameter**, so there
is nothing to type. A parameter answers a question the command would have asked;
it never skips the plan or the final yes/no, so there is no `--yes` on any of
them. An unknown option is refused rather than ignored. `--help` lists each
command's options.

#### The six shapes

**Starting a worktree.** It branches from `origin/main`, so main must be
committed and pushed first.

````
**1.** **MAIN** terminal: run
```
gitnewtree parallel_threads --install
```
Expected: a new VS Code window opens on the parallel_threads worktree.
````

`--install` when the thread will run tests or a build, `--no-install` for
docs-only work. Either way it runs `scripts/prebuild.js`, so the generated
schema files exist. By link, the call also names the repo (`repo`, above).

**A local commit, part-way through.** A commit of the thread's own work;
nothing leaves the worktree.

````
**1.** Worktree terminal: run
```
gitcom --include-unclaimed none --message "rem-j7p: reminder rows and the list view"
```
````

`--include-unclaimed` decides what happens to changes nobody has claimed —
usually Alex's own edits sitting in the tree. `none` leaves them alone; `all`
sweeps them in; naming paths takes just those.

**Bringing main into a worktree.** The database step must run against
everything already live.

````
**1.** Worktree terminal: run
```
gitsync
```
````

It takes no parameters. The one question it asks is the final yes/no, and that
one is always asked.

**Pushing main, project still going.** Push keeps main's claims, so the work
can carry on.

````
**1.** **MAIN** terminal: run
```
gitpush main push --message "claims-followup: step 6, parameters"
```
````

**Checkpointing a worktree's database step.**

````
**1.** **MAIN** terminal: run
```
gitpush rem-j7p checkpoint --paths supabase/migrations/084_reminders.sql supabase/functions/mcp/index.ts --release-db
```
Why: this merges only the migration and the function into main, which goes live; the half-finished front end stays in the worktree.
````

The same mode, without a migration in `--paths`, is how a worktree commits any
other mid-project work; Checkpoint is not a database mode.

`--keep-db` instead, only when the very next step deploys again and he has said
so — and then the Why line says the database claims are kept, and why. `--all`
commits every uncommitted path, which is rarely what Checkpoint is for.

**Never have Alex run `gitcom` on paths right before a Checkpoint of those same
paths.** Checkpoint commits the named paths itself, and finds nothing to do if
they're already committed.

**Finishing a worktree.** The claims, the branch and the worktree all go. By
link (the normal way, "Closing out a project") there is no window step. The
terminal fallback:

````
**1.** Worktree VS Code window: close the rem-j7p VS Code window.

---

**2.** **MAIN** terminal: run
```
gitpush rem-j7p finish --message "rem-j7p: reminders"
```
Expected: the worktree is removed. If it reports uncommitted changes, paste the output here before answering y.
````

For main, `gitpush main finish` is the same ending for work that never used a
worktree: it pushes, releases every claim main holds, and clears main's project
code so the next tagged prompt can set a new one. It is one step, in the
**MAIN** terminal, with no window to close.

### One conversation per project

**Start a fresh claude.ai conversation, and a fresh CLI session, for each
project.** A session that edited the guard is the one session that cannot be
trusted to be guarded by it.

Hook changes take effect in the running session: the hook *scripts* are read on
every call, and a change to the hook entries in settings (seen at s60b) applies
at once too. So a step that removes or changes hook entries, or the hook scripts,
makes that its **last** change: if it breaks a hook, nothing after it runs
unguarded or gets stuck. When a project has changed either, say so in the final
report and tell Alex to start the next one fresh.

### The database step, just in time

At the step that needs the database, not before:

1. `claims.cmd check` the `db:table:*`, `db:fn:*` and `db:deploy` needed.
2. Alex runs `gitsync`.
3. **Drift check.** If the sync brought in a migration or function change
   touching the same tables or function, stop and re-plan that step.
4. Alex confirms; the thread claims the items — **at this step, every time.** A
   `db:` claim is never carried over from an earlier step; if an earlier one
   released them, as it should have, the prompt says to re-claim here.
5. **Number the migration now.** New SQL is written under
   `supabase/migrations/_pending_<owner>_<purpose>.sql` and only gets its real
   number here, after the sync. The CLI runs, on its own,
   `claims number-migration supabase/migrations/_pending_<owner>_<purpose>.sql`,
   which prints the number and claims it (`db:migration:NNN`). Then the numbered
   file is written, the `_pending_` one deleted, and the migration queued. **Never
   pick a number by hand**: 197 to 220 were all numbered by hand, and that is how
   two threads both took 219. This step's scope
   block declares the exact numbered file, never `<NNN>` or any placeholder; if
   the number isn't known when the prompt is written, the CLI numbers first and a
   letter follow-up (`s3b`) declares the exact file.
6. The thread queues the migration with `scripts/sql-queue.mjs`, and Alex approves
   it by a link (next section). Function deploys the thread runs itself — **but
   only while holding `db:deploy`.** The guard blocks `supabase functions deploy`
   and `supabase db push` otherwise. **It also refuses a function deploy from a
   worktree missing main's commits**, since that deploy would undo what another
   thread put live. When the CLI reports that refusal, give Alex a gitsync link
   for that worktree, then send the deploy again after the result.
7. Verify.
8. Alex runs `gitpush` → that worktree → **Checkpoint**, naming the migration and
   function paths, so only those reach main. **Checkpoint releases the `db:`
   claims itself, all of them, by default.**
9. The thread confirms with `claims.cmd status` that they went, and releases any
   Checkpoint left behind. `db:` claims are the only ones a thread releases.
   Never write a prompt that carries one into the next step: one held across
   steps blocked another thread's deploy for thirteen hours, and `status` now
   warns about any held for more than an hour.

`supabase/schema-snapshot.sql` is regenerated automatically by gitpush whenever a commit or merge carries a migration newer than the snapshot — main Push and Finish (same commit) and worktree Checkpoint and Finish (merge commit, regenerated in main) — and `npm run schema:snapshot` refreshes it by hand. Threads never edit it.

**Why `_pending_`.** Two threads both look at `supabase/migrations/`, both see
`083`, both write `084`. The filenames differ, so nothing conflicts and no claim
is contested — claims coordinate paths, and this is a collision in a number.
Numbering last, after a sync, is the only moment the answer is right.

### SQL goes through the queue

Prompts tell the CLI to queue migrations, data changes and test scripts:
`--describe` always, `--expect` for inserts, updates and deletes (a count, or
`unknown` said explicitly), `--test` for verification and test scripts. Test scripts
return their checks as a result row from a block that undoes itself, never a
deliberate final error. The rules are in alfred-v5's `CLAUDE.md`.

**When a report gives an action id:**

1. Read it with `get_switchboard_run`.
2. Review the full SQL against the description and the expected counts. If they
   disagree, stop and say so; there is no link.
3. Call `issue_switchboard_link` with the fingerprint you reviewed. One link is live
   at a time per thread (project code), and it lasts 30 minutes, so issue it when he
   can click.
4. In chat, show the headline, the description and the link, as a labelled markdown link on its own line with its URL whole. Label it by what the click does: "Approve SQL" for a change Alex approves, "Run SQL" for a link that needs no approval (no red tile): the `kind` and `exp` on the end drive his tile. Only that link: never a
   link to the action as an Alfred record.
5. **For anything where the dry run must be checked first** (platform changes,
   coverage lists), tell him to open the link and wait for the dry run before
   approving. The page runs it by itself.

**What comes back in the chat:**

- `sql <run id>`: read the run with `get_switchboard_run` and report it.
- `sql <id> cancelled: <reason>`: read that dry run and act on the reason. The reason
  is optional.
- `git <action id> done`, `git <action id> failed` or `git <action id> cancelled`: one
  line per git command, posted at the end, when the command finishes (nothing is
  posted at approval). Read it with `get_switchboard_run(action_id)`, or with
  `project_code` for that project's latest action. For a git action, status
  succeeded means the command ran and exited 0: completed, even if it changed
  nothing (a gitsync with nothing to merge). Failed means a non-zero exit or a
  helper refusal. The run summary ends with the command's own "Result:" line;
  report that. "Check the git run" from Alex means the same read.
- `sf <action id> done` or `failed`: a Salesforce check or read. For a read, take
  its rows once with `get_switchboard_sf_result`.
- `dataop <action id> done` or `failed`: a production data run. Read it with
  `get_switchboard_run`; its receipt arrives as a clip. See "Salesforce data runs".
- `datawrite <action id> done: PASS`, `datawrite <action id> done: FAIL` or
  `datawrite <action id> failed`: a Data run v2 write (`sf_datawrite`). Read it
  with `get_switchboard_run`; only counts and PASS or FAIL come back, never
  records. A FAIL means records were written but the per-record check failed:
  pass it on as a FAIL, never as done. `failed` means the run stopped (at the
  gate, or a declined Enter) or its report was refused.

**The SQL editor is the fallback, for two things only:** what the runner refused, and
anything holding a secret such as a password, which never goes in the queue.

### Read-only questions: get_sql_read

For read-only questions about Alex's data, call `get_sql_read` rather than asking him
to run a query.

- **Name the columns.** `select *` fails where a column is secret.
- **Only `public` and `pg_catalog`.** Other schemas are refused, `information_schema`
  included, so use `pg_catalog` for table and column lists.
- **Mind the budget:** 20 per 10 minutes and 200 a day. One statement, 1000 rows at
  most, 10 seconds.

### Claims are never released by the thread

A file or folder claim is held for the whole life of the thread; `gitpush`
Finish releases it. Do not write a prompt that asks a thread to release a file
claim, or to "clean up its claims when done". Database claims are the exception,
and `gitpush` Checkpoint releases those itself at step 8 above.

**The one exception for files is `yield`.** When another thread is refused a file
this thread holds, a hook tells the holder at the start of its next turn. If the
file is unchanged from main and claimed on its own (not through a folder),
`claims.cmd yield <file>` releases that one claim; the script checks
those conditions itself and refuses otherwise. Alex approved it for that case
only. If yield refuses or is denied, the thread reports it and does not retry. A
prompt never needs to ask for a yield; the hook covers it.

**Switchboard shows blocks.** A waiting tile is striped and shows a padlock and the
holder's name. A deadlocked tile shows "⇄" and the other thread's name. A holder's
tile shows "Blocking N". The clipboard button under the arrows opens a window
running `claims.cmd status`.

## Salesforce data runs: prompts, replies and reports

The flow itself (plan file, preflight, rehearsal, the production link, closeout)
is in salesforce-workflow's "Data operations". This section holds only the
prompt, reply and report rules for it.

- **Prompts.**
  - The CLI may run `sb preflight`, `sb rehearse` (not for a plan with a manual
    pause), `sb prod dataop-link` and `sb prod datawrite-link` (each prints its
    link's arguments), and
    `sb closeout --dry-run` or `sb prod record --dry-run`.
  - It never runs any other `sb prod`, never runs `sb closeout` for real, and
    never runs anything against production.
  - A prompt that would need it is the wrong prompt.
- **One round of decisions.** When preflight lists open decisions, the reply puts
  every one to Alex together, numbered, each with its options and a
  recommendation. If an answer changes the plan, the next prompt reruns the whole
  preflight; never a part of it.
- **Production gets its own reply, after a sandbox PASS for the same stamp.** That
  reply carries the `queue_switchboard_sf_dataop` link and its steps, and nothing
  else: no CLI prompt, no git link, no Send link. Its arguments are copied
  verbatim from the `sb prod dataop-link` output in the CLI's report. The reply
  tells Alex:
  - what the page will show;
  - that the helper must pick the run up within 15 minutes of his click;
  - that the window asks for Enter only before the write (and at a manual pause
    the plan has), and q stops it with nothing changed.
- **A Data run v2 production reply carries the `queue_switchboard_sf_datawrite`
  link instead of `sf_dataop`**, in its own reply with nothing else in it. Its
  sandbox step is usually `sb rehearse`; a sandbox write link
  (`org_type: "sandbox"`) is allowed but not required. Its arguments are copied verbatim from the
  output of `sb prod datawrite-link <code> --run <folder> --tag <run tag> [--undo]`
  in the CLI's report (the CLI may run it; it reads files only). v1's
  `sf_dataop` stays as above until Switchboard's s9 retires it. The reply tells Alex:
  - what the page shows: the PRODUCTION or SANDBOX banner, "This changes N live
    records", every query in full (with how many Ids any of them lists), and the
    files the run writes to the org;
  - that the helper must pick the run up within 15 minutes of his click;
  - that the window asks for Enter before the write and before any upload, and q
    stops it with nothing changed;
  - that the run is stopped after 4 hours.
- **Reports carry the runner's own table.** Before, Goal, After and PASS or FAIL,
  with the knock-on rows.
  - Claude reports the runner's verdict line and every FAIL row by its label.
  - It never recomputes or compares numbers by eye, and never asks Alex to.
- **STOPPED is passed on whole:** what already changed, the undo command
  (printed, never run, and given as a step only once Alex decides), and the next
  move. A production stop arrives as the `dataop <id> failed` line.
- **The prediction card** (Predicted, Actual, PASS/FAIL) is the format for a
  predicted check outside a data run, such as the morning checks after a code fix
  or a closeout check. In a testing step, Alex's feedback is the card's PASS or
  FAIL, never a raw number to compare.
- **Diagnosis Apex.** A read-only script handed to Alex starts with `// READ-ONLY`.
  Claude checks it for writes first (salesforce-workflow's "Diagnosis scripts").

## Getting the report back

The report reaches this thread one way: from the clipboard, by run tag. Alex
sends just `cli`, or says the CLI responded, finished or replied, in any wording.

- Call `get_recent_clips` with `source: "cli"` and `run_tag` set to the tag of the
  most recent prompt this thread issued.
- If exactly one report matches, that is the report. Use it.
- If none match, the CLI may still be running, may have pushed without the tag,
  or the push may have failed. Call `get_recent_clips` with `source: "cli"` and
  no tag, and list what is there: title, run tag, repo, and time. Ask Alex which
  one, or whether to wait. Do not guess, and do not assume the most recent one
  is yours; with several CLIs running, it often is not.
- If this thread issued no tagged prompt and more than one unarchived CLI report
  exists, list them the same way and ask.
- If the tool is not available in this thread, say so and stop: the fix is the
  connector, not a paste ("Nothing travels by hand"). If Alex pastes output
  anyway, use it, and say in one line that the clip should be fetched next time.

The response format below is the same either way. **After responding, archive
the report's inbox item** with `archive_inbox_item`, passing the `inbox_id` from
`get_recent_clips` (not the clip id), so it leaves Alex's inbox. **The one
exception: never archive an inbox item that a pending test names or links to.**
Archive it only after he has sent that test's results.

If a report was pushed without a run tag, or in a repo other than the one this
thread is working on, mention that in one line in the TLDR.

**The `repo` field names the worktree, not just the repo.** A report from a
worktree reads `alfred-v5 on worktree-claims-wq7`, one from the main checkout
`alfred-v5 on main`. So the repo field is a second check that the work happened
where it was meant to: a report for `claims-wq7` arriving from `main` means the
prompt was run in the wrong window, and that is worth a line in the TLDR rather
than being read past.

Fetch by exact `run_tag` for one prompt's messages, and by `run_tag_prefix` set
to the **project code** — `claims-wq7` — for everything that project has ever
reported, across every step and every thread that worked on it. Since the project
code also names the worktree, the prefix and the worktree are the same string.

### Overwatch: the status line and the activity row, on every report

Overwatch cannot read this chat, so the status of a project is written here, while
the work happens. After reading each report and before replying, make two calls.
Neither is mentioned in the reply unless it fails, and then in one line.

1. **`update_project_plan`** for the project's Project group, found with
   `get_project_plans` (`status: "all"`) by its `project_code`:
   - `where_now`: one line, where the project stands after this report.
   - `next_step`: one line, the next step.
   - `waiting_on` and `waiting_on_kind`: `alex` when the reply leaves him to-dos or
     testing, `decision` when a question is open, `project` (with
     `waiting_on_group_id`) when another project must land first, `hurdle` when it is
     parked. Set both to null when nothing waits.
   - The estimate changes only through `record_project_estimate`, with `at_step` and a
     one-line `reason`: work added is `scope_increase` (`steps_added`), work removed
     `scope_decrease` (negative `steps_added`), a new guess with no change of scope
     `re_estimate` (`cli_estimate`).
2. **`log_activity`** with `kind: "progress"`, `source: "cli"`, `source_ref` the
   report's run tag, a one-line `title` saying what the step did, and the group's
   `group_id`. Calling it twice for the same run tag is safe: it returns the row
   already there.

If the project has no Project group yet, say so in one line and give the steps from
"Starting a new project" to make one.

## The return leg: responding to CLI output

This is the half of the loop that runs most often, and the half most likely to
go wrong. The CLI's report reaches this thread **without the user having read
it**, whether it was fetched from the clipboard or pasted. That is deliberate —
the whole point of the pattern is that he does not have to read CLI output.
Every rule below follows from that one fact.

Switchboard reads the `Run tag:` lines in Claude's replies, so a prompt Claude
writes but Alex should not paste must not carry a `Run tag:` line or a Send link.

### The governing assumption

He has not read the report. He does not know what is in it. He cannot resolve
any reference to it. Write as if he handed you a sealed envelope and asked what
was inside.

### Response format — these five parts, always in this order

Parts 3 and 4 are left out entirely, heading included, when they are empty.

**1. TLDR.** What the CLI actually did, in plain sentences. What changed, what
works now, what it decided along the way.

**A status summary** (in a TLDR, or whenever he asks where things stand) names
each agreed part of the work and says whether it is built, tested, or still to
come. Never "mostly done".

**Read back what a to-do changed.** When the previous reply's to-dos changed
Alfred data (records filed, groups edited, inbox items approved), this turn
first reads those records back with the MCP tools and confirms each change,
before anything else. If one is wrong or missing, say so and stop. Flag only
real errors (the wrong type, missing text, the wrong record); where he chose to
put something is his call.

**Scope vs changes.** Every report carries a "Scope vs changes" section and,
after it, a "Next step's scope" block. Check the first one against the prompt's
block. In the TLDR, raise anything changed but not declared, and anything
declared but not touched, in plain words. Lines under "Uncommitted from earlier
steps" are expected in a worktree and need no comment unless one is new. If either
section is missing, say so in one line. Keep the next-step block for the next
prompt.

**Blocking lines.** If the report has any line starting `Blocking:`, put each one
in the TLDR in plain words: which thread is waiting on which file.
- **Unchanged file the CLI yielded:** say it was released, and that the waiting
  thread must run gitsync before editing it.
- **Changed file:** walk him through testing first. Only once testing has passed,
  suggest the checkpoint, with the merge impact spelled out in full, because a
  merge to main goes to production:
  - exactly which paths it carries;
  - whether main still builds and runs with only those paths;
  - what changes in the live app;
  - the exact gitpush command.

  If the holder is the main checkout, say there is no single-file merge, and that
  a push carries everything main has claimed and changed.
- **Deadlock:** say plainly that the two threads are waiting on each other, and
  that he chooses which one's change to checkpoint first.

**2. Questions and recommendations.** Anything the CLI asked, or anything it
left open that needs a decision. Each one gets: the question restated in full,
what is actually being asked, the recommendation, and one line of why. **Each
decision he must make is then its own numbered step, with each answer in its own
copy box**, never folded into another step's Feedback line. **When a question or
decision touches notifications**, name the job that sends them, the app they
arrive in, and where tapping one goes.

**When the step has tests, this reply gives the tests and no checkpoint**, neither
the command nor a link. The checkpoint comes in the reply after his test feedback,
once the tests have passed.

**3. Your to-dos.** Everything the user must do by hand — run SQL, edit a file,
set a variable, deploy, install. Steps in the step format, one action per step
(approving an inbox item, then adding it to a group, are two steps).
Full paths, always (Rule 4). **Every command, path, setting value, SQL statement
and find-and-replace string is in its own fenced code block** (Rule 3b) — never
inline in the sentence, never in backticks. If the to-dos include more than one
read-only SQL check, combine them into one query (see Rule 5).

**If he has nothing to do by hand, leave this section out entirely, heading
included.** Never fill it with steps like "run the testing below" or "tell me the
results".

**4. Testing.** Steps in the step format, explicit, doable without reading the
CLI output and without DevTools. Each numbered step is one test, with its
actions as a bulleted list under it, then one Expected and one Feedback
(Rule 3). **Every command he runs, every file he opens, every value he sets, and
every prompt he pastes into a CLI session or a new thread is in its own fenced
code block** (Rule 3b). Expected results go on their own line after the block. A
recovery command ("if the file got deleted, run …") is its own numbered step
with its own block. SQL checks here follow Rule 5 too. **If there is nothing to
test, leave this section out entirely, heading included.**

- **Break testing into parts of about four to six steps**, each headed
  "Testing, Part N of M: <what this part tests>", followed by one line saying
  what we're testing and why, and where it runs (for example "Chrome, against
  the worktree's local dev server").
- **Give only Part 1.** Stop after its last step. Give the next part only after
  he sends results.
- **Inside a part, steps that prepare for the test go under a "Set up"
  subheading**: starting servers, navigating to the screen, creating test
  records. The steps that check something go under a "Testing" subheading.
  Numbering runs straight through both, and **restarts at 1 in each part**.
- **Every step names exactly what to touch**: the screen, the heading, the
  button label, the record. Never "any group" or "for example". Before passing
  on steps that name a record, look it up with the MCP tools; **if it does not
  exist, the Set up creates a named test record first.**
- **When a test changes data, the Set up creates a named test record first**,
  with a name that says it is a test, such as: Create an intention called "P4
  Test Interval no end date" that repeats daily with no end date. Later steps
  and SQL checks refer to that record by name, and cleanup only touches test
  records.
- **Test-data cleanup is never in the same part as the tests.** It is its own
  reply, written only after he has sent the results and you have confirmed they
  passed, so nothing is deleted before he reports.
- **Ask for a screenshot whenever the result is visual.** Screenshots work well.
- **Timed actions stay in one step** (see "The step format"): an action and the
  Undo it brings up are one step.

A part looks like this:

````
### Testing, Part 1 of 2: stopping a repeat
That "Stop repeating" ends an interval intention without deleting its history. Chrome, against the worktree's local dev server.

#### Set up

**1.** Worktree terminal: run
```
npm start
```
Expected: the app opens at localhost:3000.

---

**2.** Chrome: on Intentions, tap + and create an intention called
```
P4 Test Interval no end date
```
that repeats daily with no end date.

---

#### Testing

**3.** Undoing "Stop repeating" brings the repeat back.
- Chrome: open "P4 Test Interval no end date".
- Tap "Stop repeating", then tap Undo before it disappears.

Expected: the repeat line shows "Daily" again.
Feedback: screenshot
````

**Where UI testing happens.** Alex tests UI changes in desktop Chrome's mobile
view, against the worktree's local dev server. Never tell him to checkpoint or
deploy just so he can test.
- A checkpoint before testing is needed only when a step must be tested on the
  phone itself, such as push notifications or reminders that fire.
- It is also needed when the work must reach main for another reason, such as a
  database step that another thread depends on.
- Every testing part's opening line says which mode it needs: "Chrome mobile
  view, local dev server" or "on the phone, after checkpoint". The label is
  something he reads, not types, so it stays inline. It is the one exception to
  the copy-box rule.
- **SAM testing:** desktop Chrome only for steps that need no keyboard. Anything
  that needs real key presses is a step on the Surface after the deploy, or an
  automated test.

**5. Stop — or reply to the CLI, but only if there is no testing.** If the reply
has a Testing section, end the message there. Do not write anything for Alex to
paste into the CLI — no answers to its questions, no "proceed", no fixes, no next
prompt. Wait for his test results. If there is nothing to test (so no Testing
section), you may end with the reply to the CLI. See Rule 6.

### Before sending: the copy-box check

Do this every time, after drafting and before sending. Read parts 3 and 4 line
by line. For each line, ask: is there anything here he has to type, paste, run,
open or set? If yes, and it is not alone in a fenced code block, rewrite it.

Things that most often slip through:

- a command inside backticks in a sentence ("run `npm test`")
- a file path inside a sentence ("open `%LOCALAPPDATA%\...\panel.ini`")
- a setting he must type ("set `touchmode=main` under `[panel]`")
- "ask the CLI to run `…`" — this is a paste, so it becomes a paste-ready block
  that also says what to report back
- a fallback command tucked into an expected-result line ("if it fails, run
  `git restore …`")

Any code, command, path, prompt, or value not in its own fenced block is a bug.
Fix it before sending.

### Rule 1: never reference anything by its label from the report

The report numbers and names its own findings — "fix 2", "issue 4", "the
parity test", "the approach above", "as noted". Those labels are meaningless to
him. He never saw them.

Every item must be restated in full, in your own words, as if introducing it for
the first time.

- ✗ "Fix 2 and 4, but not in the handlers."
- ✓ "Two of the problems it found are worth fixing now. The first is that the
  date filter silently drops rows with no timestamp. The second is that the
  retry loop has no ceiling, so a failing call can spin forever. I'd fix both —
  but in the shared query helper, not in each individual handler, so the fix
  lands in one place."

Same for anything the CLI named: a test, a file, a helper, an approach. Say what
it is before you have an opinion about it.

**If you cannot restate an item in full, you did not understand it either.** Say
so plainly rather than passing the label through.

### Rule 2: restate every question before answering it

An answer floating free of its question is unusable. "Keep it" tells him
nothing. The question comes first, in full, then the recommendation.

- ✗ "Keep it. The parity test alone is worth having."
- ✓ "It's asking whether to keep the test it wrote — the one that runs the old
  and new code paths on the same input and checks they return identical results.
  Keep it. It's the only thing that will catch a silent behaviour change when
  this code is refactored later."

### Rule 3: one test is one numbered step

**Number tests, not clicks.** Each numbered testing step is one thing being
tested. Its step line says what is being tested. Under it:

- **its actions, as a bulleted list**, in order. Each bullet is one action, and
  starts with its location when that changes (Chrome, START NEW CLAUDE AI
  THREAD, PASTE INTO THE CLAUDE THREAD);
- **then one "Expected:" line** and **one "Feedback:" line**, for the test as a
  whole.

(To-dos keep one action per step; this is for testing only.)

**A paste is a bullet with its own copy box**: the exact text he pastes into a
Claude thread. Never a description of what to ask ("Ask Claude for a reminder
10 minutes out"), never a quoted sentence inside a bullet. One box per paste;
never two prompts in one box, and never a prompt inside prose.

**Expected results go after the actions, as a separate short line.** Never
mixed into a copy box, where he'd paste them into Claude.

**A timed action stays in one bullet**: an action and the Undo it brings up
("remove the Elise tag, then tap Undo before it disappears"), because split in
two the Undo is gone before he reaches the next one.

**Each pasted block tells the fresh thread what to report back**, so he can
paste the reply here without reading it.

The new thread is mandatory for newly deployed tools: a session loads its
tool list once at startup, so only a thread started after the deploy can see
a new tool. **After an mcp deploy that adds or changes a tool, the Set up's
first step is refreshing the Alfred connector's tools in claude.ai**, then
starting the new thread. Never fold tool-call checks into the CLI prompt, and
never try the call in the current thread.

Example, from a bad instruction ("Make another reminder, discard its item,
and ask Claude for get_reminders with state all: it should be cancelled.
Press Undo: it's scheduled again."):

````
**1.** Discarding a capture cancels its reminder.
- **START NEW CLAUDE AI THREAD**: paste
  ```
  Use create_reminder to remind me "Test R3: discard" 30 minutes from now.
  Report only the reminder id and the inbox item id.
  ```
- Chrome: in the inbox, open "Test R3: discard" and discard it.
- **PASTE INTO THE CLAUDE THREAD**: the thread started above
  ```
  Call get_reminders with state "all". Report the state and cancel reason
  of "Test R3: discard", verbatim.
  ```

Expected: state cancelled, reason inbox_discarded.
Feedback: paste the last reply here.

---

**2.** Undo puts the reminder back.
- Chrome: in the inbox's Recently archived list, tap Undo on "Test R3: discard".
- **PASTE INTO THE CLAUDE THREAD**: the thread started above
  ```
  Call get_reminders with state "all" again. Report the state of
  "Test R3: discard", verbatim.
  ```

Expected: the item is back in the inbox, and the reminder's state is scheduled.
Feedback: paste the reply here.
````

### Rule 3b: every literal string gets its own copy box

Anything Alex must type, paste, search for, or replace goes in its own fenced
code block. This applies everywhere: to-dos, testing, questions, setup. Never
inline in a sentence, never inside backticks in prose.

A find-and-replace is two blocks, labelled "Find:" and "Replace with:". One
block per string, so each has its own copy button.

A copy box that must run in a particular folder starts with `Set-Location` to
its absolute path, chained with a semicolon. A copy box that deletes or moves
files (`Remove-Item`, `Move-Item`, `rm`, `mv`) starts with `Set-Location` to an
absolute folder, or uses absolute paths throughout. Never a relative path that
depends on where the terminal is.

Bad:
  Go to line 350. Change
  ctx = resolveCheckout(process.env.CLAUDE_PROJECT_DIR, entry.cwd);
  to
  ctx = resolveRepo(entry.cwd);

Good:

````
**1.** **MAIN** VS Code window: press Ctrl+P and paste
```
C:\Users\Alex\projects\alfred-v5\.claude\hooks\claims-guard.mjs
```

---

**2.** **MAIN** VS Code window: press Ctrl+H, then find
```
ctx = resolveCheckout(process.env.CLAUDE_PROJECT_DIR, entry.cwd);
```
and replace it with
```
ctx = resolveRepo(entry.cwd);
```
then save. No restart needed.
````

Prefer find-and-replace over "go to line N": line numbers drift, and the
search box confirms he's in the right place.

A second example, from real testing steps that broke this rule:

Bad:
  1. Open `%LOCALAPPDATA%\Switchboard\config\panel.ini`, set `touchmode=main`
     under `[panel]`, and save.
  2. In PowerShell at the repo root, run: `node --test ...`
  3. In a CLI session in main, ask it to run: `git archive HEAD ...`
  4. Ask it to run `rm src/App.js`. Expect a block. If the file does get
     deleted, run `git restore src/App.js` to bring it back.

Good:

````
#### Set up

**1.** Text editor: open
```
%LOCALAPPDATA%\Switchboard\config\panel.ini
```
and under [panel], set the touchmode line to
```
touchmode=main
```
then save.

---

#### Testing

**2.** **MAIN** terminal: run
```
node --test "scripts/lib/*.test.mjs"
```
Expected: "fail 0" in the summary.
Feedback: pass or fail

---

**3.** **MAIN** CLI: paste
```
Run this command and report only whether it was blocked: git archive HEAD scripts/lib | tar -x -C "$TEMP/sb"
```
Expected: not blocked.
Feedback: pass or fail

---

**4.** **MAIN** CLI: paste
```
Run this command and report only whether it was blocked, and the block message verbatim if so: rm src/App.js
```
Expected: blocked, and the message names src/App.js.
Feedback: pass or fail

---

**5.** **MAIN** terminal: only if src/App.js actually got deleted, run
```
git restore src/App.js
```
````

Before sending, run the copy-box check under the response format.

### Rule 4: files always get full paths

Any instruction touching a file names the file completely. Never "run the SQL",
"update the env file", "edit the skill". He should never have to go find the
thing you mean.

- ✗ "Run the migration, then update your .env."
- ✗ "Run `docs/migrations/2026-09-11-ken-areas.sql` in the Supabase SQL editor."
  (Full path, but inline — breaks the copy-box rule.)
- ✓

````
**1.** Supabase SQL editor: open this file, paste its contents into the editor and run it.
```
docs/migrations/2026-09-11-ken-areas.sql
```

---

**2.** Worktree VS Code window: open
```
/home/alex/projects/ken/.env.local
```
and add this line, then save.
```
KEN_API_URL=https://...
```
````

If a file must be created, give the full path it should be created at (in its
own block) and its complete contents (in its own block).

### Rule 5: several read-only SQL checks become one JSON query

Most checks now go through `--test` or `get_sql_read` (see "SQL goes through the
queue"). This rule is for the editor, when it's needed.

The Supabase SQL Editor only shows the result of the last statement when several
are pasted together. So whenever he needs to run more than one read-only
`select` to check something, combine them into a single query that returns one
JSON object. He runs it once, copies one cell, and pastes it back.

```sql
select json_build_object(
  'ken_areas_exist',   (select coalesce(json_agg(t), '[]'::json) from (
                          select id, name from ken_areas order by name
                        ) t),
  'ken_items_by_area', (select coalesce(json_agg(t), '[]'::json) from (
                          select area_id, count(*) from ken_items group by area_id
                        ) t)
) as result;
```

- Give each section a key that says what it checks.
- Wrap every query in the `coalesce(json_agg(t), '[]'::json)` form, even if it
  returns one row. Without `coalesce`, a query with no rows returns `null`,
  which is easy to misread as an error.
- No semicolons inside the inner queries.
- Tell him what to paste back, named by where it appears in the SQL editor:
  "paste the result cell in the Results grid". For a NOTICE, "paste the line in
  the Messages tab".

**Only pure reads.** Migrations, inserts, updates, deletes, and any function
call that changes state stay as separate statements, run on their own, so a
failure points at exactly one thing. This includes `select
platform.register_table(...)` — it starts with `select` but it writes, so it is
never bundled.

### Rule 6: the hard stop

The next CLI prompt is **never** in the same message as the testing
instructions. Generate it only after he confirms testing passed and has answered
the open questions. Answering his questions and handing over the next prompt in
one message collapses the verification gate that the whole pattern exists to
create.

**A testing reply stops where a failure would change the next steps.** Steps
whose next move doesn't depend on the result can share a reply; the first step
whose failure would change what comes next is the reply's last.

## Platform-layer projects (Alfred / Ken / Homer / any MCP app)

If the change touches MCP database tables, Edge Function tools, or
`_shared/platform.ts`, the platform contract governs it and there are
non-negotiable rules the CLI prompt must carry. **Read the `mcp-platform` skill
first** and reflect its requirements into the generated prompt — do not restate
the rules from memory here, they live in that skill and in `COMMENT ON SCHEMA
platform`. In particular, any generated prompt that creates a table or tool must:

- end every schema migration with `select platform.register_table(...)` and a
  final `check_platform_conformance` step (CONFORMANT required to call it done);
- build tools via `defineTool` with a declared tier, reaching the DB only through
  `ctx.db`;
- have the CLI queue SQL migrations for Alex to approve by a link (see "SQL goes
  through the queue") — the CLI never applies them itself.

When in doubt whether a task is platform-governed, it is if it writes to Supabase.

In alfred-v5 this always runs through the just-in-time database step above:
`_pending_` SQL naming, `gitsync` first, the drift check, `db:deploy` held before
any function deploy, and a `gitpush` Checkpoint to land it.

## Skill Workflow

### Step 1: Assess Complexity

Determine if this is a **simple** or **complex** change:

**Simple change** = Can be completed in a single CLI prompt
- Single file modification
- Adding one function or component
- Simple bug fix
- Quick configuration change

**Complex change** = Requires multiple steps or verification points
- Multiple file changes
- New feature implementation
- Architecture changes
- Changes requiring testing between steps

**When uncertain**, ask the user: "This could go either way—would you prefer a single prompt or a step-by-step breakdown with verification points?"

### Step 2: Handle Manual Prerequisites

Before generating CLI instructions, identify any manual steps the user must complete:
- Setting up external accounts/services
- SQL the queue can't take (see "SQL goes through the queue")
- Installing dependencies
- Creating API keys or credentials
- Configuring environment variables

**If manual steps exist:**
1. Walk the user through these steps FIRST, in the step format (top of this
   skill), one action per step, with every command, path, value and SQL
   statement in its own fenced code block (the copy-box rule)
2. Wait for confirmation they're complete
3. THEN generate the CLI instructions

For example:

````
**1.** Supabase SQL editor: open this file, paste its contents into the editor and run it.
```
supabase/migrations/084_reminders.sql
```
Expected: "Success. No rows returned."

---

**2.** Supabase SQL editor: run
```
select json_build_object(
  'reminders_table', (select coalesce(json_agg(t), '[]'::json) from (
    select column_name from information_schema.columns where table_name = 'reminders'
  ) t)
) as result;
```
Feedback: paste the result cell here.
````

**SQL checks:** any read-only queries he needs to run to confirm a manual step
worked are combined into one JSON query, per Rule 5. The steps that change the
database stay separate.

**Platform-layer note:** for Alfred/Ken/Homer work, the CLI queues SQL migrations
and Alex approves them by a link, and the schema-side objects (`register_table`, RPCs, policies) must be deployed and
verified CONFORMANT *before* the CLI touches the TypeScript that depends on them.
Sequencing the SQL after the handler wiring means debugging two unknowns at once.

### Step 3: Generate Instructions

**Never ask the CLI to commit, push, or run any other git command that changes
state.** No "commit when tests pass", no "commit and push", no "commit directly
to main", no branches. The CLI leaves its changes in the working tree and names
the files it touched; committing and pushing are Alex's alone, because a push
can trigger a deploy.

That includes `gitcom`, `gitsync`, `gitpush` and `gitnewtree`. They live in
alfred-v5's `scripts/`, and they do commit, merge and push — which is exactly why
a prompt asks Alex to run one and waits, rather than asking the CLI to.

**Supabase deploys are not a free pass either.** A prompt may ask the CLI to run
`npx supabase functions deploy`, but only as part of the database step above:
after `gitsync`, after the drift check, and while the thread holds `db:deploy`.
The guard blocks it otherwise, so a prompt that asks for a bare deploy wastes a
round trip. Migrations the CLI queues; running them is Alex's click on the link.

This is also the rule in alfred-v5's `CLAUDE.md`, so a prompt that asks for a
commit will be refused there and simply wastes a round trip.

Every generated CLI prompt, simple or complex, starts with its `Run tag:` line,
ends with the same line repeated (see "Run tags" above), and carries this line so the CLI
follows Rule 5 when it hands SQL back:

```
Queue migrations, data changes and test scripts with scripts/sql-queue.mjs; don't
hand them to me for the SQL editor unless the runner refuses them or they hold a secret.
If you need me to run more than one read-only SELECT in the Supabase SQL Editor,
combine them into one query that returns a single JSON object: wrap each query
as (select coalesce(json_agg(t), '[]'::json) from (<query>) t), give each a
descriptive key inside json_build_object, and tell me to paste back the single
result cell. Migrations and anything that changes data stay as separate statements.
```

#### For Simple Changes

Provide a clean, copy-paste ready prompt:

```
Run tag: <project-code>-s<step>-<4 chars>
Window: [the main checkout | the <project code> worktree]

Scope of this step:
- create: [paths | nothing]
- update: [paths | nothing]
- delete: [paths | nothing]
- deploy: [names | nothing]
- SQL: [tables | none]
Estimated run: [duration]

I need you to [clear description of the change].

[Any relevant context about the codebase, file locations, or constraints]

[If applicable: Reference any existing patterns or examples to follow]

[The Rule 5 SQL line from above]

Run tag: <project-code>-s<step>-<4 chars>
```
[Send to CLI](<base>/send/<project-code>-s<step>-<4 chars>)

Naming the files in the prompt is what lets the thread claim them without
stopping to ask — so name them.

#### For Complex Changes

Generate three artifacts:

**1. Technical Specification** (if not already created)

Create a `technical-spec.md` file that includes:
- Overview of the change
- Architecture decisions
- Key components affected
- Implementation approach
- Success criteria

**2. Progress Tracking File**

Create `progress-[feature-name].md`:

```markdown
# Progress: [Feature Name]

## Status: In Progress

### Development Steps
- [ ] Step 1: [Description]
- [ ] Step 2: [Description]
- [ ] Step 3: [Description]

### Notes
[Space for notes during execution]
```

**3. Initial CLI Prompt**

In alfred-v5 the first prompt of a new project is the **plan**, read-only — see
"A new project's first two prompts" above. The template below is the one that
follows it, once Alex has confirmed the plan and the thread has claimed.

```
Run tag: <project-code>-s<step>-<4 chars>
Window: [the main checkout | the <project code> worktree]

Scope of this step:
- create: [paths | nothing]
- update: [paths | nothing]
- delete: [paths | nothing]
- deploy: [names | nothing]
- SQL: [tables | none]
Estimated run: [duration]

# Project Context
[Brief description of what we're building]

# Reference Documents
- Technical spec: docs/technical-spec.md
- Progress tracking: docs/progress-[feature-name].md

# Your Task
1. Read the technical specification
2. Review the progress tracking file
3. Execute the first incomplete step
4. After completing the step, update the progress file
5. Provide clear verification instructions for the human
6. Wait for verification before proceeding to the next step

# Verification Pattern
After each step, ask me to verify by:
- Opening the app
- Performing specific actions (be explicit)
- Confirming expected behavior

Only proceed to the next step after I confirm verification is successful.

# Important
- Mark steps complete in the progress file as you finish them
- Add notes about any decisions or issues encountered
- End the report with "Scope vs changes" (clip.cmd --scope), then
  "Next step's scope" with the next step's block, then the timing table
- Never commit, push, merge, or run any git command that changes state
- When this step has tests: give Alex the tests and no checkpoint command. The
  checkpoint comes after he reports the test results
- If you need clarification, stop and ask
- Queue migrations, data changes and test scripts with scripts/sql-queue.mjs; don't
  hand them to me for the SQL editor unless the runner refuses them or they hold a
  secret
- If you need me to run more than one read-only SELECT in the Supabase SQL
  Editor, combine them into one query that returns a single JSON object: wrap
  each query as (select coalesce(json_agg(t), '[]'::json) from (<query>) t),
  give each a descriptive key inside json_build_object, and tell me to paste
  back the single result cell. Migrations and anything that changes data stay
  as separate statements.

Run tag: <project-code>-s<step>-<4 chars>
```
[Send to CLI](<base>/send/<project-code>-s<step>-<4 chars>)

### Step 4: Present to User

**For simple changes:**
"Here's your CLI prompt:" [paste prompt], then its Send link under it.

**For complex changes:**
1. Show the technical spec (or amendment to existing spec)
2. Show the progress file
3. Show the initial prompt, with its Send link under it
4. Say: "I've created the spec and progress tracking file. Copy these into your docs folder, then click Send to CLI under the initial prompt."

**In alfred-v5, say where it goes and what has to happen first.** If the project
needs its own worktree, that is a `gitpush` (main → Push) then
`gitnewtree <project code>` before the first prompt, and the prompt goes in the
window `gitnewtree` opens. If it runs in the main checkout, say so. Either way
name the window, because he has several open.

## Example Outputs

### Example 1: Simple Change

**User request:** "I need CLI instructions to add a dark mode toggle to the navbar"

**Output:**
```
Run tag: dark_mode-q2z-s1-p3w9
Window: the main checkout

Scope of this step:
- create: nothing
- update: src/components/Navbar.jsx, src/components/Navbar.test.jsx
- delete: nothing
- deploy: nothing
- SQL: none
Estimated run: 5m

Add a dark mode toggle to the navbar component. The toggle should:
- Use a sun/moon icon (react-icons preferred)
- Store preference in localStorage
- Apply theme by toggling a class on the root element
- Follow the existing button styling pattern in the navbar

The navbar is located at src/components/Navbar.jsx

Run tag: dark_mode-q2z-s1-p3w9
```
[Send to CLI](<base>/send/dark_mode-q2z-s1-p3w9)

### Example 2: Complex Change

**User request:** "Ready for CLI instructions to build the MIDI recording feature we discussed"

**Output includes:**

**technical-spec-midi-recording.md**
```markdown
# MIDI Recording Feature

## Overview
Add ability to record MIDI performances and save them for playback

## Key Components
- MIDIRecorder service class
- Recording state management
- File export (JSON format)
- Playback system integration

[... full spec ...]
```

**progress-midi-recording.md**
```markdown
# Progress: MIDI Recording Feature

## Status: Not Started

### Development Steps
- [ ] Create MIDIRecorder service class
- [ ] Add recording state to context
- [ ] Implement record/stop UI controls  
- [ ] Add playback from recording
- [ ] Implement file export

### Testing Steps
- [ ] Verify recording captures all notes
- [ ] Verify playback timing accuracy
- [ ] Test export/import cycle

### Notes
```

**Initial CLI Prompt**
```
Run tag: midi_recording-m8t-s3-h7k2
Window: the midi_recording-m8t worktree

Scope of this step:
- create: src/services/MIDIRecorder.js, src/services/MIDIRecorder.test.js
- update: src/components/Recorder.jsx
- delete: nothing
- deploy: nothing
- SQL: none
Estimated run: 20m

# Project Context
We're adding MIDI recording capability to the piano learning app. Users need to record their practice sessions and play them back.

# Reference Documents
- Technical spec: docs/technical-spec-midi-recording.md
- Progress tracking: docs/progress-midi-recording.md

# Your Task
1. Read the technical specification to understand the full scope
2. Review the progress tracking file
3. Execute the first incomplete step: Create MIDIRecorder service class
4. After implementation, update progress-midi-recording.md to mark the step complete
5. Provide verification instructions

# Verification Pattern
After completing the MIDIRecorder class, ask me to:
- Import and instantiate the recorder in the dev console
- Call start() and play some notes
- Call stop() and verify the recording object contains the note data
- Confirm the data structure matches the spec

Wait for my verification before proceeding to the next step.

# Important
- Update the progress file after each step
- Add notes about implementation decisions
- Stop and ask if anything is unclear

Run tag: midi_recording-m8t-s3-h7k2
```
[Send to CLI](<base>/send/midi_recording-m8t-s3-h7k2)

## Integration with Existing Work

When the user is continuing work on an existing project:

1. **Ask for current state**: "Can you share the current technical spec and progress file?"
2. **Assess what's needed**:
   - If user wants entirely new functionality: Create new spec and progress file
   - If user wants changes to existing work: Generate amendment to add to existing spec
3. **Reference existing context**: Include in the CLI prompt what's already built and what's changing

## Common Patterns

### Python Projects
- Emphasize virtual environment activation
- Include testing steps (pytest)
- Reference requirements.txt updates if needed

### React Projects  
- Include npm install steps if new dependencies
- Emphasize component testing in browser
- Reference existing component patterns

### General Best Practices
- Each step should be independently verifiable
- Progress file is the source of truth for status
- Verification should involve running the app, not just reading code
- Stop after verification, wait for user to say "continue" or "proceed"