---
name: work-model
description: The terms and general rules for how Alex's work is planned, split into threads, coded, counted, reported and closed. cli-workflow, salesforce-workflow, sf-diagnose and overwatch load it. Load it whenever a Project, phase, task, step, turn, thread, hub, code, chat name, message id, project report or closeout is planned, named or counted.
---

Skill version: 2026-12-07d (message rules; all CLI work belongs to a Project; the hub's phase close; registration by the gitnewtree link; terms fixed in the moved text)

# Work model

## 1. What this skill is

This skill holds the terms and the general rules that every thread follows. Other skills point here rather than
repeat these rules. The reasons behind each rule are in the decision log, not here. The decision log is kept in
Alex's claude.ai Project (claude.ai's own folder of chats and documents, which is not an Alfred Project). Where
this skill and another skill disagree, this skill wins until the other one is fixed.

Names used throughout:
- **Alfred** is Alex's own app. It holds his Projects, their plans, status and counts.
- **Overwatch** is the part of Alfred that plans and watches work across all of Alex's apps.
- **Switchboard** is the tool that links each claude.ai chat to its CLI. It keeps claims and the git commands, and
  shows each thread as a tile on its panel. Its guards are checks that refuse a CLI command or prompt before it
  runs.
- **The CLI** is Claude Code running in a terminal.
- **A worktree** is a separate git checkout of a repo, made by `gitnewtree`, so threads never edit the same folder.

Only the words are settled here. Code names, field names and command names (`project_code`, `sb project add`,
projects.json) keep their current names until Switchboard Project Tracking changes them (section 13).

## 2. Planning and work

There are two lines: one for planning, one for doing the work.

**Planning** is portfolio, lane, slice.
- A **portfolio** is Overwatch's ordered plan for one area of work.
- A **lane** is a parallel stream inside a portfolio, such as Main, Side road or Fast track. A lane has at most one
  slice in progress at a time.
- A **slice** is a set of phases of one Project, placed in a lane. A slice never spans two Projects and is never
  smaller than a phase.

**Work** is Project, phase, task, step, with turns counted beside steps.
- A **Project** is an Alfred Project group, and nothing else. It is a bundle of work Alex chooses.
- A **phase** is part of a Project. It is numbered and named (phase 2, cli-workflow), never lettered (no 7b, no
  Phase A). It ends with the code working and something gained, and it says which phases it waits on. Phases may
  run in parallel.
- A **task** is one named piece of work, done by one thread, inside one phase. A task ends with something you can
  check: a commit when it changed files, otherwise a recorded outcome (a decision, a verdict or a test result) in
  the thread's reply or CLI report. A task that changes files is a **build task**; one that ends in a recorded outcome is an
  **outcome task**. The word "task" alone always means this. The other kind is always called a **scheduled task**.
- A **step** is one chunk of CLI work, roughly one prompt. Steps measure time.
- A **turn** is anything that needs work from Alex. Turns measure his effort. Each reply that gives Alex any action
  counts as one turn, whatever the size of the action.

Steps and turns are counted in whole numbers, never fractions. Older lettered phases, task ids and fractional
counts are left as they are; history is not renamed.

A client fix, or a batch of fixes approved together, is a phase of that client's engagement Project (the one
Project that holds all the work for that client).

## 3. Sizing and shaping

Size the work before deciding its shape: first how big it is, then how many threads it needs. An exploration
thread, such as an audit, may run at the start of a Project or at the close of a phase to do this.

Size limits:
- A project doc is at most 15,000 characters.
- A phase doc is at most 25,000 characters.
- A phase is at most about 80 steps.

Going over a limit means splitting the Project or the phase. An estimate that grows by half again (for example
from 20 steps to 30) means a decision with Alex before more work starts.

A Project splits by size, not by subject. Phases of one Project may sit in different lanes; slices place them.

## 4. Threads

A **thread** is the whole unit of work: its chat, its CLI session, its worktree and its tile on the Switchboard
panel. Its two working parts are:
- the **chat**, the claude.ai side. "Claude" on its own means the chat.
- the **CLI session**, Claude Code in a terminal. It is always called "the CLI".

There are three kinds of thread:
- A **hub** coordinates a Project's other threads and keeps its decision log. A hub runs only outcome tasks and
  never changes files, so it never runs build tasks. The hub moves to a fresh chat early: at every phase close, and
  after a run of long reports.
- A **build thread** owns the build tasks of its part of the work. It may also run outcome tasks on its own work,
  such as a test or a paper walk (going through the work on paper with Alex, with nothing run).
  It closes only when the hub says so.
- A **solo thread** does both jobs, with no hub. Whether a phase runs as a solo thread is decided per phase. A
  phase may run solo only if all three hold: its work is in one repo; no clear gain comes from about five CLI
  steps that could run in parallel; and it is at most 25 CLI steps. A solo phase inside a Project whose other
  phases have a hub is allowed.

How a Project runs (one solo thread, or a hub plus build threads) is decided at the start and checked again at
each phase. A thread unsure whether its Project has a hub asks Alex.

**All CLI work belongs to an Alfred Project.** Before a chat writes the first CLI prompt for any work, the work
is attached to its Project. If the right Project doesn't exist, it is created, placed in Overwatch's portfolio
with its lane set, and its plan written. Which Project is Alex's choice. The work then follows a thread's
start-up (cli-workflow's "Starting a new thread").

A thread lives for one phase. It earns its place with about five steps of work that can run independently of the
other threads.

Every thread works in its own worktree. There is no exception, not even for read-only diagnosis.

Every thread is registered with Switchboard. A `gitnewtree` link that names `client` (`queue_switchboard_git`,
command `gitnewtree`) registers the thread itself: after making the worktree it runs `sb project add` with that
client, the repo and a lane (Main unless the link names one), and leaves a thread already in projects.json as it
is. A thread started without that link (in the terminal, or by a link with no `client`) includes registering it
in its start-up, with `sb project add` (or its projects.json entry), in any repo. The alfred-v5 form is:
```
sb project add <code> --client alfred --repo "C:\Users\Alex\projects\alfred-v5"
```
Leaving out `--client` fails.

Threads may share a repo. Claims (the locks `claims.cmd` keeps on files) decide who edits what.

These happen one at a time, through the hub, and only after asking Alex: installs of Switchboard, Alfred deploys
and migrations, and Salesforce org deploys. A solo thread asks Alex directly. A change to Switchboard is installed
with Switchboard's own Reinstall, from its tray menu; `install.ps1` is the fallback only when Reinstall fails.

A thread that resumes after a pause runs `gitsync` (Alex's command that brings main's latest commits into the
worktree) before its first step.

A new thread gets a new thread code. A moved chat keeps its code (section 5).

## 5. Codes and names

- **Project code.** Two or three readable letters, then three random characters, written together with no hyphen,
  for example `sbx4m`. It is unique across Projects and is stored in the Alfred Project's `project_code` field.
- **Thread code.** The thread name, the project code and the code suffix, joined by hyphens, for example
  `skills-sbx4m-k3t`. The new shape starts only once a check confirms Switchboard and Alfred accept it; until then
  a new thread keeps the old two-part shape (thread name and code suffix, e.g. `actblue_templates-k7v`). It names
  the thread's worktree, claims and run tags. The Project collects every thread code
  it has had, so its counts include every thread. Threads started before Dec 6 keep their old codes, which have no
  project code inside them.
- **Thread name.** The short readable first part of a thread code (`skills`). Keep it short: run tags are capped
  at 40 characters.
- **Code suffix.** The three random characters at the end of a thread code (`k3t`).
- **Thread initials.** Two letters that stand for a thread inside task ids (`wm`).
- **Task id.** The phase number, a dot, the thread initials and a number, for example `2.wm1`. The number counts
  that thread's tasks. The id is a name, not an order.
- **Run tag.** The first and last line of every CLI prompt: the thread code, the step and four random characters,
  for example `skills-sbx4m-k3t-s4-h2qd`.
- **Message id.** The thread code, the letter m, a number and a version letter, for example
  `skills-sbx4m-k3t-m3a`. An unsent message that is revised keeps its number and takes the next letter (`m3a`,
  then `m3b`). A sent message is never revised: a correction is a new message that names the one it corrects.
- **Chat name.** A status word, a few words, then the thread code, for example
  "Not done Work model skill skills-sbx4m-k3t".

The status words, and what Switchboard does with each:

| Status word | Meaning | What Switchboard does |
|---|---|---|
| Not done | The live chat of the thread. | Links the thread code to this chat. |
| Paused | The thread is stopped for now. | Keeps the chat linked; shows the tile as paused. |
| Moved | The thread went on in a new chat. | Stops linking the thread code to this chat and links it to the chat that replaced it. The thread keeps its code. The only change Alex makes is the status word, Not done to Moved. |
| Done | The thread is finished. | Releases the chat. |

Field and command names are written in backticks, like `project_code`. In prose, "project code" means only a
Project's code. A thread's code is always called the "thread code".

## 6. Messages between threads

Every message between threads carries a message id. It opens with a From line and a To line, each naming a thread
by its chat name without the status word.

An answer names the id of the message it answers. A message counts as answered only when a reply names its id. A
thread that has sent a message needing a reply, and has no answer naming its id, is waiting on that thread.

Messages go only through the hub. Build threads write to the hub, and the hub passes on what another thread needs.

**The message ledger.** The ledger lets Alex see whether he and the thread still need to talk, or whether the
thread is now waiting on others. A thread ends a reply with a message ledger when that reply writes a message to
another thread, and only then. Under the heading "Message ledger" come three lines, in this order:
1. **Waiting for you to paste:** every message or prompt in this reply that Alex still has to carry, by id, and
   where it goes.
2. **I owe:** every message promised or still to write, including any held back, with why it is held.
3. **Expected back:** every reply, report or message awaited, from whom, and what will trigger it.

A line with nothing in it says "Nothing". The ledger shows the state after the reply. It names messages by id and
threads by chat name without the status word. It is for reading only, and never in a copy box. It is the last thing in the
reply, except where a prompt and its Send link (the link that sends the prompt to the CLI) must end the reply; then
the ledger goes just above the prompt.

"Expected back" is also the check against stacking messages: a thread sends no new message to another thread while
a reply that the new message would depend on is still expected.

**One thing to carry.** A reply gives Alex one thing to carry: a message to another thread or a CLI prompt, never
both. The one exception: a hub broadcasting one message to several threads.

**Which messages need a reply.**
- A build thread never marks a message to its hub "No response required". After each message it waits for the
  hub's reply (which may be "Acknowledged. Continue.") before writing its next CLI prompt.
- Only a hub may mark a message "No response required", and only for information sent to its own build threads
  (one, or a broadcast). The hub confirms every thread got it (today through the message ledger's "Waiting for
  you to paste" line; later through the message log) and flags Alex for any that didn't.
- Messages between hubs always need a reply.
- A thread that finds a conflict in a "No response required" message still replies.

## 7. Counting and reporting

**The header.** Every reply to "cli" or "com", in any letter case, starts with three lines:
1. the phase, by number and name;
2. the task, by id and name;
3. the step, and the turns counted so far.

**Per reply**, the caps are in section 8, with the instruction format.

**CLI reports** are at most 25 lines. A length set in a step's prompt overrides that cap, and the report then says
so in one line.

**The project report** shows, for each thread, its tasks with: task id, task, turns with the step range beside them,
status, and waits on. A wait is shown only when it crosses threads or comes from outside the Project. A blank cell
means that thread is waiting.

**Status lives in Alfred.** The Project's status line says in words where the work stands and what comes next.
Alfred's records hold the numbers: estimates, steps and turns.

### Overwatch: the status line and the activity row, on every report

Overwatch cannot read this chat, so the status of the work is written here, while
the work happens. After reading each report and before replying, make two calls.
Neither is mentioned in the reply unless it fails, and then in one line.

1. **`update_project_plan`** for the thread's Project group, found with
   `get_project_plans` (`status: "all"`) by its `project_code`:
   - `where_now`: one line, where the work stands after this report.
   - `next_step`: one line, the next step.
   - `waiting_on` and `waiting_on_kind`: `alex` when the reply leaves him to-dos or
     testing, `decision` when a question is open, `project` (with
     `waiting_on_group_id`) when another Project must land first, `hurdle` when it is
     parked. Set both to null when nothing waits.
   - The estimate changes only through `record_project_estimate`, with `at_step` and a
     one-line `reason`: work added is `scope_increase` (`steps_added`), work removed
     `scope_decrease` (negative `steps_added`), a new guess with no change of scope
     `re_estimate` (`cli_estimate`).
2. **`log_activity`** with `kind: "progress"`, `source: "cli"`, `source_ref` the
   report's run tag, a one-line `title` saying what the step did, and the group's
   `group_id`. Calling it twice for the same run tag is safe: it returns the row
   already there.

If the work has no Project group yet, say so in one line and give the to-dos from
cli-workflow's "Starting a new thread" to make one.

## 8. Replies to Alex

### The copy-box rule (applies to every reply of every skill that loads the work model)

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

This holds in the to-dos, the tests, setup and manual prerequisites,
answers to questions, and anywhere else. The prose around a block says what to
do with it; the block holds only the literal text. Expected results go on a
separate line after the block, never inside it. See cli-workflow's Rule 3b and
cli-workflow's before-sending check for the details.

**Copy boxes are only for text he must paste or type.** Text he only reads (a
proposal a tool returned, a summary, the wording a screen should show) goes in a
plain quote (`>`), not a copy box. A reply word he must send ("yes", "approve")
is something he types, so it gets its own copy box.

**Links he clicks (a SQL link, Send to CLI) are labelled markdown links
on their own line**: never in a copy box and never a bare URL.

**A link's label and its to-do say what the click does.** "Approve" appears only when the click is Alex approving something (the tile shows red). A SQL link whose kind needs no approval, such as a test run, is labelled "Run SQL" (or "Run SQL test"), and its to-do says run, not approve.

### The instruction format

Every instruction a thread gives Alex — to-dos, set up, testing, git
commands, closeout — uses this one format, so no action gets buried in prose or
in a table. It sits on top of the copy-box rule; it does not replace it.

- **Every action he takes is a numbered item** (a to-do or a test). Nothing he
  must do sits in prose above, between or after the items.
- **When prose comes before the numbered items**, put a bold
  **Instructions:** heading on its own line before item 1, so the items are
  easy to find.
- **In to-dos, set up, git commands and closeout, one action is one to-do.**
  Copying from a file and pasting it into claude.ai is one to-do, not two;
  approving an inbox item and then adding it to a group are two to-dos.
  **Testing is numbered by test, not by click** (cli-workflow's Rule 3).
- **A decision he must make is its own numbered item**, with each possible
  answer in its own copy box. Never fold a decision into another item's
  Feedback line.
- **Name claude.ai settings by the label he sees** (for example Settings,
  Connectors). When unsure of the exact label or path, say so rather than guess.
- **The item line** is the number in bold (**1.**), then the location, a colon,
  then the action. Only the number is bold.
- **The location is always stated and exact.** Use one of: "Worktree
  terminal", "Worktree CLI", "Worktree VS Code window", "**MAIN** terminal",
  "**MAIN** CLI", "**MAIN** VS Code window", "**START NEW CLAUDE AI THREAD**",
  "**PASTE INTO THE CLAUDE THREAD**", "**CLAUDE THREAD**", "This chat", "Supabase SQL editor",
  "Chrome", "Switchboard", "Text editor". MAIN and the CLAUDE THREAD
  locations are always in bold capitals, because they are the locations that
  differ from where he would normally be. The first item in a new thread says
  START NEW CLAUDE AI THREAD; a paste into any other thread says **PASTE INTO THE CLAUDE THREAD:** then the thread's name and code, for example "**PASTE INTO THE CLAUDE THREAD:** data runs sb3_dataruns-t8m" (a test thread with no code: "the thread started in item 1"). Any other action in a thread, such as renaming it, says **CLAUDE THREAD** and its name and code. Every other location is plain text. For a worktree, name it when more
  than one is open. In repos other than alfred-v5, a location is named by its
  folder (for example "Terminal at C:\Users\Alex\projects\team-impact"), not
  "MAIN".
- **Under the item line comes the copy box**, if there is one. **A terminal copy
  box is a single line**: several PowerShell commands are chained with
  semicolons, never put on separate lines. **After any install, the PATH reload
  goes at the start of the next command's copy box.** **Any terminal item that
  must run in a particular folder starts its copy box with `Set-Location` to that
  folder's absolute path**, chained with a semicolon
  (`Set-Location "C:\Users\Alex\projects\actblue\common-defense"; sf org list`).
  Never "in your terminal at the X folder" with no command to get there. **A
  command that deletes or moves files starts with `Set-Location` to an absolute
  folder, or names every path absolutely**, so it can't act on whatever folder
  the terminal happens to be in.
- **A Chrome extension reload goes in the same to-do as the reinstall** that
  copies the new version in, with an Expected line naming the new version (for
  example "Expected: chrome://extensions shows Alfred's Clipboard 1.2.11").
  Reloaded before the reinstall, Chrome keeps the old version; split into two
  to-dos, the reload gets skipped. **Chrome loads the installed copy, so every
  extension change needs the reinstall, even when the CLI's report says "no
  reinstall needed".**
- **Then an "Expected:" line**, only when there is something specific to see.
  **Every terminal item has one**, so a command that fails silently shows.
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
- **A "Why:" line** only for an unusual or risky item, such as a checkpoint
  that merges specific files into main. Never for routine items: finish, push,
  sync, running a migration, renaming the chat.
- **A horizontal rule (---) between items.**
- **No checkboxes** (they are static and misleading), **no tables**, no closing
  line telling him to reply with results, and no preview of what comes next.
  The reply ends at the last item.
- **Instructions must be accurate about what actually happens.** Never add an
  item out of caution. Example: closing a worktree's VS Code window ends the
  Claude session running in its terminal, so there is no separate "exit the
  Claude session" to-do.
- **Timed actions stay in one item.** When an action brings up something that
  disappears after a few seconds, such as an Undo button, the follow-up goes in
  the same item as the action that triggered it: "remove the Elise tag, then
  tap Undo before it disappears". The Expected line covers both. Split into
  separate items, the Undo is gone before he reaches the second one. This is
  the one exception to one action per to-do.

**Caps per reply.**
- A reply gives at most 3 tests.
- A reply gives at most 5 numbered items in all, tests and to-dos together.
- Each test checks one thing, with its clicks as bullets beneath it.
- Nothing is bundled to stay under a cap: several checks or actions are never buried in one test or to-do.
  Anything more goes into the next reply, or becomes a walk (its own task across several replies).

Why: Alex would always rather take more turns than risk a missed test or step.

#### Check before you write a to-do or test

An item that names something that does not exist, or hides a second action, is
the most common way an item goes wrong. Before sending any to-do or test:

- **Everything an item names comes from this same reply.** Every link, tile,
  button and prompt is taken from a tool call or a template read in the reply
  that gives the item, never from memory or an earlier reply. Call
  `queue_switchboard_git` first and give the link it returns; never write an
  approve link with a placeholder (`/approve/PENDING`). Name a tile or button
  only once it exists. After a long chat has been compacted, read the prompt
  template again before writing a prompt, so its closing Run tag line is not lost.
- **One action per numbered to-do** in to-dos, set up, git and closeout. Never a
  second action in the prose beside a copy box: if the to-do also needs a reload,
  a click or a check, it is its own to-do (the Chrome reload and the Undo button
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

### Friction: log it, and don't fix it yet

When Alex misses or misreads an instruction, says a format or flow is not working,
or has to correct how something was presented, call `log_friction` straight away,
without asking:
- `what_happened`: what happened, in plain words, with the step it happened at.
- `process`: `cli_testing_steps`, `cli_prompt`, `todos`, `closeout`, `inbox`,
  `other`, or `skill:<name>` when one skill's rule caused it.
- `project_code`: this thread's code.
- `suggested_fix`: only when one is obvious.

Mention it in one line in the reply ("Logged as friction: the copy box hid to-do
1"). **Do not change any skill's rules, the work model's included, because of one entry.** Fixes wait for a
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

## 9. Documents

Each kind of thing has one home:
- This skill holds every general rule.
- The project doc says what the Project is.
- A phase doc says what one phase builds.
- The decision log says why things changed. It is never the only home of a rule.
- Counts and status live in Alfred records.
- A repo's progress file holds technical notes: each step's scope block and the step timing log. It holds no status
  and no checkboxes.
- Registers, like an audit's list of findings, are temporary.
- Claude's memory is never the home of a rule.

Skills count against a thread's reading budget. Every skill a thread loads counts.

A decision record has three parts: a one-line decision (the part a hub loads), a longer context, and the thread
that made it.

Alfred will store the project doc and the phase docs, with a tool the CLI can call. Until then, the claude.ai
Project doc is the only copy, and each prompt carries the parts its step needs.

## 10. Closing

**Closing a thread.**
1. A build thread sends the hub its closing message: its message id, its final count, that its worktree is
   removed, and that its claims are released.
2. It waits for the hub's reply.
3. Only then does it give Alex its last message: it is done and nothing else is coming. That message ends with two
   instructions: rename the chat "Done …", then close its browser tab. Always say "rename the chat", never
   "rename the tab".

A solo thread has no hub, so it closes straight to Alex with that last message.

**Closing a Project.** The closeout reads the phases still to do from the plan (the project doc, until Alfred
stores phases). It never asks Alex which phases remain. If other phases are still to do, the Project stays open.

**The hub's phase close.** When a phase closes, the hub:
1. corrects the estimate;
2. records what the phase shipped;
3. checks the slice, and marks it done only if all its phases are done;
4. checks Alfred's intentions, closing finished ones and creating new ones from what the phase found;
5. updates the friction log, resolving what the phase fixed;
6. checks every thread: chat names right, VS Code windows closed, Switchboard tiles closed as needed.

At Project closeout, the hub also tells Alex whether the Project group stays open.

## 11. Rules that never change

- Neither the chat nor the CLI ever touches production.
- The CLI never commits, pushes or merges. Those are Alex's.
- No continuous (24/7) heartbeats or polling across a network: nothing that keeps checking in with another
  machine on a timer. Anything that crosses the network repeatedly has a
  clear start and end, and is pointed out to Alex. A one-off wake-up is fine, and so is a repeating check that stays
  on Alex's computer.
- Installs and deploys happen one at a time (section 4).
- The prompt guard (Switchboard's check on each CLI prompt) has an escape: a prompt starting "override:". Only Alex
  types it. A thread never writes it into a prompt unless Alex asks for it in that reply.
- A skill changes only through planned work, in this order:
  1. the repo copy is edited in a worktree;
  2. a cold review (a fresh reviewer who has not seen the work);
  3. a validation run (the changed skill used once on real work);
  4. a checkpoint (Alex's `gitpush` mode that puts chosen files into main);
  5. then the skill card (the card that installs the skill into Alex's claude.ai account), made from main.
  A skill is never changed from a passing comment.

## 12. Words to avoid

| Don't say | Say instead |
|---|---|
| project, for a thread | thread |
| project code, for a thread's code | thread code |
| hub Project | a Project run as a hub plus threads |
| chat title | chat name |
| conversation | chat, or thread for the whole unit |
| Claude's turn | reply |
| step, for one of Alex's numbered items | to-do or test |
| slice, for a phase or a fix | phase |
| a lettered phase (7b, Phase A) | a numbered, named phase |
| fractions of a step or turn | whole numbers |
| phase, for the parts of a logic run (a Switchboard data run that runs code) | request |
| closeout, for a logic run's last part | logic run clean-up |
| task, for a scheduled task | scheduled task |
| a Fast track prompt | work in the Fast track lane |
| a thread's lane in Switchboard | the portfolio lane its slice is in |
| rename the tab | rename the chat |

## 13. Known gaps

- **Code and field names.** Switchboard's names still say "project" for a thread: projects.json holds threads,
  `sb project add` registers a thread, and `--lane` takes a lane value that is being dropped. Switchboard Project
  Tracking (planned work to keep Projects, phases and docs in Alfred) renames them after a full search. Until then,
  use the names as they are, and stop passing a lane.
- **Registration.** Only a `gitnewtree` link that names `client` registers a thread (section 4). A thread started
  any other way stays unregistered until its start-up registers it, and until then Switchboard's start check shows a
  red row for it.
- **Paused and Moved.** Switchboard's code knows only Not done, Done and "(handed off)", an older marker that
  released a chat. The change for Paused and Moved is with Switchboard Console (the Project that changes
  Switchboard's code). "(handed off)" retires in favour of Moved.
- **Three-part thread codes.** The new shape starts only once a check confirms Switchboard and Alfred accept it
  (inbox b99ee110); until then a new thread keeps the old two-part shape (thread name and code suffix, e.g.
  `actblue_templates-k7v`).
- **Documents in Alfred.** Alfred does not store project and phase docs yet (section 9).
