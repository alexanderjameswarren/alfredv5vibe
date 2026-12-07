---
name: work-model
description: The terms and general rules for how Alex's work is planned, split into threads, coded, counted, reported and closed. cli-workflow, salesforce-workflow, sf-diagnose and overwatch load it. Load it whenever a Project, phase, task, step, turn, thread, hub, code, chat name, message id, project report or closeout is planned, named or counted.
---

Skill version: 2026-12-07b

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
projects.json) keep their current names until Switchboard Project Tracking changes them (section 12).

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
each phase.

A thread lives for one phase. It earns its place with about five steps of work that can run independently of the
other threads.

Every thread works in its own worktree. There is no exception, not even for read-only diagnosis.

Every thread is registered with Switchboard. `gitnewtree` will do this itself. Until it does, register a thread as
its repo's skill says today (client threads with `sb project add`); alfred-v5 threads are usually not registered
(section 12).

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

## 7. Counting and reporting

**The header.** Every reply to "cli" or "com", in any letter case, starts with three lines:
1. the phase, by number and name;
2. the task, by id and name;
3. the step, and the turns counted so far.

**Per reply**, Alex gets at most 3 tests and at most 5 numbered items in all, tests and to-dos together. Each test
checks one thing. Several checks or actions are never bundled into one test or to-do to stay under the cap. More
than that goes to the next reply, or into a walk (a task that goes through many checks with Alex).

**CLI reports** are at most 25 lines. A length set in a step's prompt overrides that cap, and the report then says
so in one line.

**The project report** shows, for each thread, its tasks with: task id, task, turns with the step range beside them,
status, and waits on. A wait is shown only when it crosses threads or comes from outside the Project. A blank cell
means that thread is waiting.

**Status lives in Alfred.** The Project's status line says in words where the work stands and what comes next.
Alfred's records hold the numbers: estimates, steps and turns.

## 8. Documents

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

## 9. Closing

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

## 10. Rules that never change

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

## 11. Words to avoid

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

## 12. Known gaps

- **Code and field names.** Switchboard's names still say "project" for a thread: projects.json holds threads,
  `sb project add` registers a thread, and `--lane` takes a lane value that is being dropped. Switchboard Project
  Tracking (planned work to keep Projects, phases and docs in Alfred) renames them after a full search. Until then,
  use the names as they are, and stop passing a lane.
- **Registration.** `gitnewtree` does not register threads yet (section 4). Until it does, Switchboard's start check
  shows a red row for an unregistered alfred-v5 thread.
- **Paused and Moved.** Switchboard's code knows only Not done, Done and "(handed off)", an older marker that
  released a chat. The change for Paused and Moved is with Switchboard Console (the Project that changes
  Switchboard's code). "(handed off)" retires in favour of Moved.
- **Three-part thread codes.** The new shape starts only once a check confirms Switchboard and Alfred accept it
  (inbox b99ee110); until then a new thread keeps the old two-part shape (thread name and code suffix, e.g.
  `actblue_templates-k7v`).
- **Documents in Alfred.** Alfred does not store project and phase docs yet (section 8).
