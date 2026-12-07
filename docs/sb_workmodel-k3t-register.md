# Consistency register: Switchboard Work Model and Skills (sb_workmodel-k3t)

All 73 findings decided with Alex, Dec 5 to 7. Reasons: the claude.ai decision log, claude/sb3-decisions.md.

Written at task 1.wm2 (run tag sb_workmodel-k3t-s2-n4tc), 2026-12-05. It changes no rule file. Each finding
says what the sources say and gives options, and most also give a recommendation. **Alex decides each one.**
Every finding reads "Decision: open" until he does.

## How to read this

**Ids.** SRC: sources. T: terms. C: contradictions. A: ambiguities. S: stale lines. G: gaps. M: guard and
message text. Within each section, findings are ordered by how much a wrong reading would cost.

**File short names.** Line numbers are from main as of commit b532464, which this worktree matches, unless
marked otherwise.

| Short | File |
|---|---|
| cli | alfred-v5 `.claude/skills/cli-workflow/SKILL.md` |
| sfw | alfred-v5 `.claude/skills/salesforce-workflow/SKILL.md` |
| sfd | alfred-v5 `.claude/skills/sf-diagnose/SKILL.md` |
| ow | alfred-v5 `.claude/skills/overwatch/SKILL.md` |
| tp | alfred-v5 `.claude/skills/task-prompts/SKILL.md` |
| ae | alfred-v5 `.claude/skills/alfred-enrich/SKILL.md` |
| CL | alfred-v5 `.claude/CLAUDE.md` |
| 7b | alfred-v5 `docs/7b-run-contract.md` |
| SR | switchboard `rules/SWITCHBOARD-RULES.md`. It is printed at the start of every Claude Code session; the installed copy is identical. |
| SC | switchboard `.claude/CLAUDE.md` |
| HSW | switchboard `docs/how-switchboard-works.md` |
| RM | switchboard `README.md` |
| acct | the copy in Alex's claude.ai account, synced locally to `C:\Users\Alex\.claude\skills\synced\53d2…5b50\<skill>\SKILL.md` |
| DL R*n* | rule *n* of the 19 agreed rules, summarised from the decision log in Alex's claude.ai Project. This thread can't read the log itself. |

**Words used in this register**, explained once:
- **Alfred Project (Project group).** A group of type Project in the Alfred app. It holds a plan, a status line,
  an estimate and the codes whose steps it counts.
- **Portfolio plan.** Overwatch's plan of the order Alex means to work in. A portfolio has **lanes** (parallel
  streams, such as Main or Client work). A lane holds **slices** (a Project plus the phases planned in it).
- **claude.ai chat.** One conversation in claude.ai. **CLI session:** Claude Code running in a terminal.
  **Worktree:** a separate git checkout of a repo, made by `gitnewtree`, so threads don't edit the same folder.
  **Tile:** a project's square on the Switchboard panel, showing what its CLI is doing.
- **Run tag.** The first and last line of every CLI prompt, for example `sb_workmodel-k3t-s2-n4tc`: the code,
  the step and four random characters.
- **Claim.** A lock one thread holds on a file, so no other thread edits it (`claims.cmd`).
- **gitpush Checkpoint / Finish.** Alex's commands to merge part of a worktree into main, or all of it and
  remove the worktree.
- **Hub.** The design or diagnosis thread that coordinates a Project's build threads.
- **Skill card.** The `propose_skills` card that installs a skill file into Alex's claude.ai account.
- **projects.json.** Switchboard's local register of what it calls projects (`sb project add`). Its names
  stay (DL R18).
- **Guard.** Switchboard's hooks, which refuse a Claude Code command before it runs.

---

## 1. Sources

### SRC1. cli-workflow: the account copy and main differ under one version label
Both copies are labelled 2026-12-03a.
- acct: 2212 lines, 107,292 bytes.
- main: 2164 lines, 105,662 bytes.
- The sb3_runpages-w4p branch matches main.
- The warren_buffet_p4-r6d worktree (another thread, 19 days idle) carries 11-12a, 2028 lines.

**Only in the account:**
- acct:133-156, a whole section, "Check before you write a step":
  - everything a step names comes from the same reply, with no placeholder links;
  - one action per step;
  - a visual rule is stated back before it is built;
  - red marks only a real approval;
  - "DON'T RUN" comes first, in bold.
- acct:1270-1272: "never archive an inbox item that a pending test names or links to."
- acct:1154-1158: a datawrite `failed` means "the run stopped (at the gate, or a declined Enter)"; main :1109-1113 says "the run stopped".
- acct:1229-1230: the page shows "every query in full (with how many Ids any of them lists)"; main :1184 says "the full queries".

**Only in main:**
- main:1157-1158: the CLI may run `sb prod datawrite-link`, not only `sb prod dataop-link`.
- main:1176 and :1179-1182: "A Data run v2 **production** reply…" and "(the CLI may run it; it reads files only)".

**The rest:** line wrapping, plus the description's ":" against " — " (line 3).

**Consequence:** a card was issued with text main does not hold, and main gained text the account lacks. See C9.
Decision (Dec 7): 2.wm1 merges the account-only text into the repo copy before any other edit. The account's
"Check before you write a step" (acct:133-156) must survive: Alex has had no complaints about today's instruction
wording for weeks and wants it kept.

### SRC2. salesforce-workflow: three copies, each with text the others lack
- acct: 2026-12-03b, 723 lines, 40,108 bytes. Only the account has acct:702-706, "**Named tests only, always.**
  Every deploy, validate and test run … names its test classes … Never RunLocalTests, never RunAllTestsInOrg".
  No repo commit ever held "2026-12-03b" or this paragraph (`git log --all -S`).
- main: 2026-12-04a, 733 lines, 40,903 bytes.
  - It replaces acct:550-553's one-line logic run with three requests: Deploy and count, Start, and Check results (main:554-567).
  - It adds the code-review payload rules (main:511-517).
  - At :614 and :617-618, "Check results" does the clean-up.
- sb3_runpages-w4p branch: 2026-12-05a, 717 lines, not in main. It changes only the reads section:
  - main:658-707 levels and structured reads become SELECT queries;
  - "There are no read levels";
  - the PRODUCTION FULL DATA banner is gone.
  - The file is claimed by that thread.
- warren_buffet_p4-r6d: 11-12b, 573 lines (old).

Decision (Dec 7): 3.wm1 starts from main's 2026-12-06a (run pages' read format, shipped Dec 6 with 1.rp1) and
merges in the account-only "Named tests only, always" (acct:702-706).

### SRC3. sf-diagnose: main is ahead of the account; the branch changed it without a version bump
- acct: 11-12a, 160 lines, 10,048 bytes.
  - At acct:20-33, Starting says: register with `sb project add <code> --client <client> --repo <folder>`, no worktree, then folder and repo.
- main: 11-12b, 192 lines, 11,915 bytes (commit a837994).
  - At sfd:29-36, Starting registers the orgs first: `sf org list`, `sb org add`, `sb org verify`, then `sb project add`.
  - It adds the Drive folder rules and the hand-off steps (sfd:129-145).
- sb3_runpages-w4p branch: still labelled 11-12b, 194 lines.
  - Its changes are in reads: :39 "whether reads are switched on", :70-76 labelled SELECT reads, :168 no banner, :176-178 "There are no read levels".
  - **It changed the skill without bumping the version.**

Decision (Dec 7): 3.wm2 starts from main's 2026-12-06a. The account copy holds nothing newer.

### SRC4. overwatch: account and main match
- Both 11-30a: account 452 lines and 33,422 bytes, main 447 lines and 33,409 bytes.
- They differ only in wrapping (acct:157-164), the quoted `name:` and the final newline.
- warren_buffet_p4-r6d carries 11-13a (old).

Decision (Dec 7): No action.

### SRC5. The rule sources outside the four skills, and whether they agree
- SR equals the installed copy.
- SC is a long form of SR. It also carries alfred-v5 text: Step 0, prebuild and the SAM tests at SC:51-62, and the
  SQL sections at SC:346-449.
- teller `CLAUDE.md` (20 lines) states only that project's scope. It uses no work-model term.
- The two Overwatch task prompts use none of the terms in a clashing sense.
- 7b uses lettered phases and hub message ids (C11, G8).

Decision (Dec 7): Covered by S7, C11 and G8.

---

## 2. Terms

### T1. "thread code", "project code", and the parts of a code
This is the term that costs most: codes name worktrees, claims, run tags and the counts in Alfred.

**What sources say now:**
- **"project code" for the whole code** (`sb3_runpages-w4p`):
  - cli:589-590 "`<project>-<thread code>` together … is the **project code**";
  - CL:33-35 "A run tag's project code is everything before the step segment";
  - SR:17 "A worktree's project code is its folder name";
  - SC:66-72;
  - prompt-check.mjs:271 "with no project set".
- **"thread code" for the three characters at the end** (`w4p`):
  - cli:188-190 "THIS conversation's own three lowercase letters or digits";
  - cli:602-603 "`<thread code>` is this conversation's three characters";
  - cli:230-235 and cli:610.
- **"thread code" for a two-letter short name in task ids** (`pg`, `dr`): ow:153-155 "alphabetical order by thread code
  (for example dr data runs, hb hub…)" and "Task ids are phase.thread-code plus a number". DL R2 also calls this
  short name "thread-code".
- **"thread code" for the whole code**:
  - sfw:43 `data-ops/<thread code>/run.apex` (the folder is `data-ops/<code>/<run>`, RM:437);
  - DL R1 (the Nov 30 rule).
  - **The Nov 30 rule had no file home.** It was a chat decision kept only in Claude's memory notes: "'project' means
    only the Alfred Project; what Switchboard called a project (one chat, its CLI, its worktree, its tile) is a
    thread, and its whole code (for example sb3_pages-h6v) is the thread code, never 'project code'."
- **"project tag"** (the `SB3` in DL R6's title "Not done Run pages fixes SB3 sb3_runpages-w4p") appears in no file.

**Proposed names**, one word per thing:

| Thing | Example | Option 1 (recommended) | Option 2 | Option 3 |
|---|---|---|---|---|
| the whole code | `sb3_runpages-w4p` | **thread code** (DL R1) | thread id | code |
| the readable part before the hyphen | `sb3_runpages` | **thread name** | work name | (no name) |
| the three random characters | `w4p` | **code suffix** | thread suffix | random end |
| the two-letter short name in task ids | `fx` in `7.fx2` | **thread initials** | thread short name | task prefix |
| the Alfred Project's short label in titles | `SB3` | **project tag** | project short name | project label |

**Recommendation:** option 1 throughout. Then "thread code" means one thing, and DL R2's "thread-code" becomes
"thread initials". Field and command names stay as they are (DL R18): `project_code`, `sb project add`,
projects.json.
Decision (Dec 5, changed Dec 6 by C3): The thread code is the thread name, the project code and the code suffix,
joined by hyphens (skills-sbx4m-k3t). The code suffix is the three random characters at the end. The thread
initials are the two letters in task ids (wm in 2.wm1). The chat name is the whole chat title. The project tag is
retired. Differs from the recommendation.

### T2. "project"
**Meanings in use:**
- **The Alfred Project group:** cli:660 "One Project group per piece of work"; ow:104-108; sfd:21-23 "One Alfred
  Project for the whole engagement".
- **A thread, in Switchboard's sense:**
  - SR:16-23 "the project's spec and progress files" (:21);
  - CL:24 heading "Worktrees and project codes here";
  - cli:658 "Starting a new project" (which mixes the two);
  - cli:1012 "a fresh claude.ai conversation, and a fresh CLI session, for each project";
  - start-check.mjs:53 "Project registered";
  - RM:97 `sb project add`.
- **A piece of work in general:** cli:667 "CLI work Claude suggests is a project".
- **A side chat or side code** (ow:113-116, "another repo's thread for the same Project"). Under DL R1 this is just
  another thread of the Project.

**Options:**
1. "project" and "Project" mean only the Alfred Project (DL R1). Every Switchboard sense becomes "thread".
   "Side chat" goes.
2. As option 1, but "Switchboard project" stays in Switchboard's own docs as a qualified term.

**Recommendation:** option 1. Switchboard's printed text follows in the switchboard repo (M1, M2).
Decision (Dec 5): "Project" means only the Alfred Project. Every Switchboard sense of the word becomes "thread".

### T3. "turn"
**Meanings in use:**
- **Claude's turn in a conversation:**
  - cli:615 "EVERY TIME it hands the turn back";
  - cli:784 and :1137 "at its next turn";
  - cli:1296 "this turn first reads those records back";
  - SC:147, :151, :159, :189, :220 and :460.
- **One prompt-and-report round:** ow:167 "once turns store their sent and reported times".
- **DL R2:** "A turn is anything that needs work from Alex, and measures his effort". DL R9 counts turns in the
  project report.

**Options:**
1. "turn" only in DL R2's sense. Claude's turn becomes "reply" or "hand-back" (SR:67 already says "hand-back").
2. Keep both, qualified as "Alex's turn" and "Claude's turn".

**Recommendation:** option 1, because the counts depend on it (C10, A10).
Decision (Dec 5): "Turn" means only Alex's work. When Claude hands control back, that is a "reply".

### T4. "step"
**Meanings in use:**
- **A CLI step** `s<n>`: cli:196-207; SR:18-22 "Step 1, plan … Step 2, claim … Step 3 on"; ow:157.
- **One numbered line of instructions to Alex:** cli:44-60 "The step format"; cli:46 "Every action he takes is a
  numbered step".
- **A numbered point in a procedure:**
  - CL:43-78 "Database steps 1 to 9";
  - sfd:47-144 "the loop", steps 1 to 12;
  - cli:1777 "Step 1: Assess Complexity";
  - tp:13 "Step 8b".
- **Salesforce stages:** sfw:100-371, "Stage 0" to "Stage 8". These are already named differently.
- **DL R2:** a step is one chunk of CLI work, roughly one prompt, and measures time.

**Options:**
1. "step" means only a CLI step. Alex's numbered lines become "actions" and the step format becomes the "action
   format". Procedures use plain numbers.
2. "CLI step" for the measured unit, with "step" left loose.

**Recommendation:** option 1. It is a large rename in cli (210 lines use "step"), but counts and estimates read
"step".
Decision (Dec 5): "Step" stays for CLI work. Alex's numbered items are to-dos and tests, and "the step format"
becomes "the instruction format". Differs from the recommendation (the recommendation's names were "actions" and
"the action format").

### T5. "phase"
**Meanings in use:**
- **A phase of a Project:** cli:449-450 "the next phase starts in a fresh chat"; cli:677 "Switchboard 2.0 Phase 2";
  ow:148-151.
- **A build unit inside a slice:** ow:158.
- **A lettered design phase:** 7b:1 "Switchboard 3.0 phase 7b"; progress-sb3_pages-h6v.md:3 "Phase A".
- **The three requests of a logic run:** sfw:8 "a logic run's three phases"; sfw:512 "in three phases"; 7b:9 "three
  page phases".
- **Switchboard design phases cited as dates:** sfw:273 "until Switchboard's Phase 5"; sfw:593 "Switchboard 3.0's
  phase 7".
- **DL R2:** a phase is numbered and named, never lettered.

**Options:**
1. Keep "phase" for Projects only. A logic run's three are "requests" (sfw already calls them that, at main:554).
   Cited design phases name the date or the version instead.
2. Allow "phase" for logic runs, qualified as "page phase".

**Recommendation:** option 1.
Decision (Dec 5): "Phase" is for Projects only. A logic run has three requests.

### T6. "task"
**Meanings in use:**
- **A project task:** cli:362-363 "`Task: 4.dr3`"; ow:148-159.
- **A scheduled task:** ow:18, ow:285-292, tp throughout, cli:549.
- **DL R2:** a task is one named piece of work, by one thread, in one phase, ending with a commit.

**Options:**
1. "task" alone means a project task. The other is always "scheduled task".
2. Rename one of them, for example "job" for scheduled tasks. But Alfred's tables already use "job" for Alfred's
   own cron jobs (ow:82-83).

**Recommendation:** option 1.
Decision (Dec 5): "Task" alone means a Project task. The other kind is always "scheduled task".

### T7. "slice"
**Meanings in use:**
- **A portfolio slice** (a Project plus some of its phases): ow:184-189; cli:715-735.
- **A batch of fixes:** sfd:131-132 "a slice when Alex wants one: one slice for a batch approved together, a slice
  each when approvals come apart".
- **What older design docs called phases:** ow:158.
- **DL R2:** a slice is a planning term only, never smaller than a phase.

Recommendation: keep the portfolio meaning, and settle sfd's use under A4.
Decision (Dec 5, Dec 6): A client fix, or a batch of fixes approved together, is a phase of the client's engagement
Project. A slice is a set of phases of one Project placed in a lane. It never spans Projects and is never a single
fix.

### T8. "lane" and "Fast track"
**Meanings in use:**
- **A portfolio lane:** ow:177-183 ("Main", "SAM", "Client work"); cli:661-662.
- **Switchboard's lane field:** RM:97 and RM:143 `--lane`. projects.json holds Main, Side road and Fast track.
- **"Fast track" as a Project name to avoid:** cli:663-665.
- **"Fast track" as a kind of prompt:** tp:75-76 "a Fast track prompt when it is urgent"; ow:389 "emergency fix lane
  (a Fast track prompt)".

**Options:**
1. "lane" means only a portfolio lane. Switchboard's field keeps its name (DL R18), but its values must be the
   portfolio's lane names.
2. Retire Switchboard's lane field.

**Recommendation:** option 1, with "Fast track" defined once (A3).
Decision (Dec 5): "Lane" means only a portfolio lane. Switchboard's own lane setting is dropped, and the code change
goes to Switchboard Console (inbox fa3a1be7). Until then, the skills stop passing a lane. Differs from the
recommendation (which kept Switchboard's lane setting).

### T9. "closeout"
**Meanings in use:**
- **Closing a Project or thread:** cli:440-537.
- **Closing a Salesforce fix:** sfw:393.
- **The clean-up after a logic run:** sfw:612, "### Closeout".
- **A command:** the session rules' `sb closeout <code> --run <folder>`.
- **A friction process:** ow:280, `closeout`.

**Proposal:** "closing a thread" and "closing a Project" in prose; "logic run clean-up" for sfw:612. `sb closeout`
and the friction value stay as names (DL R18).
Decision (Dec 5): "Closeout" means a thread closeout or a Project closeout. A logic run's last part is "logic run
clean-up".

### T10. "thread", "chat" and "conversation"
**Meanings in use:**
- **A claude.ai chat:** cli:73; ae:34-35.
- **A CLI session that owns a worktree:** cli:629; SC:48-49.
- **"conversation":** cli:188 and cli:1012.
- **DL R1:** a thread is the chat, its CLI session, its worktree and its tile together.

Recommendation: "thread" in DL R1's sense; "chat" for the claude.ai part only; "CLI session" for the terminal part;
drop "conversation".
Decision (Dec 5, Dec 6): A thread is the whole unit, and its chat and its CLI session are its parts. "Conversation"
is dropped. "Chat" and "claude.ai" mean the same thing. "Claude" alone means the chat side, and the CLI side is
always "the CLI".

### T11. "hub"
**Meanings in use:**
- **The coordinating thread:** cli:443; sfd:12; sfw:174; 7b:3.
- **"hub Project"**, a Project that has a hub: cli:8, cli:445.
- **"hb hub"**, a thread's initials (ow:153).

One meaning; low risk. Recommendation: keep it, and define it in the work model.
Decision (Dec 5): Keep "hub". Say "a Project run as a hub plus threads", never "hub Project".

### T12. Terms with one meaning and no finding
- **claim:** a file or `db:` claim.
- **checkpoint:** the gitpush mode.
- **portfolio:** ow:172-176. Its rule "client work in its own portfolio" (ow:173-175) agrees with sfd:21-22 "under
  client work".

Listed so the sweep (5.wm1) needn't re-check them.
Decision (Dec 5): Claim, checkpoint and portfolio keep their one meaning each.

---

## 3. Contradictions

### C1. How production data changes: the shared rules name a path sfw calls retired
- **SR:56:** "The one exception (D1): production data changes only through an `sf_datawrite` approval link Alex
  clicks … Alex prints the link's arguments with `sb prod datawrite-link …`". The session-start text adds:
  "Afterwards Alex runs `sb closeout` … `sf_dataop` is retired for new runs."
- **sfw:498-501 (main):** "**Retired, and refusing:** `sf_dataop` and `sf_datawrite` (their queue tools say 'RETIRED:
  DON'T CALL THIS TOOL'), `sb prod dataop` and `sb prod dataop-link`". sfw:491-497 says every write goes through run
  pages.
- **cli:1149-1202 and cli:1106-1113** still teach `sf_dataop` and `sf_datawrite` as live.
- **cli:1157-1158:** the CLI may run `sb prod datawrite-link`. SR:56 says Alex prints it in his terminal.
- **Cost:** a thread can queue a retired tool, or refuse the live path, on production data.

**Options:**
1. Fix SR:56 in the switchboard repo to describe run pages, and cut cli's section to a pointer (DL R19).
2. Leave SR until Data Runs v3 lands.

**Recommendation:** option 1. The SR change goes to a switchboard-repo thread; cli's cut belongs to 2.wm1.
Decision (Dec 6): The printed rule naming the retired data-write link stays until Data Runs v3 lands, and Data Runs
v3 fixes it. No Salesforce work happens before then. Differs from the recommendation (which fixed SR:56 now).

### C2. A new phase: a new chat with the old code, or a new thread with a new code?
- **cli:449-450:** "Threads almost always close at the end of a phase, since the next phase starts in a fresh chat."
  DL R3 agrees: threads live for a whole phase.
- **cli:677-679:** "A later phase … reuses the existing Project group and keeps its original project code".
- **cli:608-611:** "If the same project is picked up in a new claude.ai thread later, keep the *original* project
  code — the worktree and its claims are named after it".
- **DL R1:** the code is the thread's own.
- **start-check.mjs:54:** "`<code>` is closed in projects.json — start under a new project code". A registered code
  can't restart once closed.
- **Cost:** split step counts, or a refused start.

**Options:**
1. Each new thread gets a new thread code. The Project collects every code with `add_project_codes` (ow:113-116
   already supports this), and `project_code` holds the hub's code.
2. One code for the whole Project, reused across phases. This contradicts DL R1 and the start check.

**Recommendation:** option 1.
Decision (Dec 6): A new thread gets a new thread code. A moved chat keeps its code, because it has the same worktree
and claims, and the old chat is renamed "Moved …".

### C3. One Project, one code?
- **cli:660-661:** "One group means one project code, one estimate, one closeout and one shipped row."
- **ow:109-116:** `steps_used` counts every code the Project has had, including side codes.
- **sfd:21-23 and sfd:133:** one Project for the engagement, and "a new project code for the fix" per fix thread.
- **DL R3:** a Project may run as a hub plus threads, each with its own code.

**Recommendation:** a Project has one main code (its hub's, or its only thread's) in `project_code`, plus each
other thread's code added. One estimate and one shipped row stay.
Decision (Dec 6): There are two codes. A project code is two or three readable letters, then three random
characters, written together with no hyphen (sbx4m). It is unique across Projects and stored in the Alfred
Project's `project_code` field. A thread code is the thread name, the project code and the code suffix. Threads
started before Dec 6 keep their codes. Differs from the recommendation.
Dec 7: the new shape waits for a tooling check (inbox b99ee110); until it passes, new threads keep the old two-part
shape.

### C4. Closing a chat
- **cli:492:** "This chat: rename it — the same name with 'Not done' removed." The examples at cli:140-142 and
  cli:507-509 do the same: "rem-j7p Reminders".
- **cli:447-449:** "then the chat rename to 'Done' with its code".
- **DL R7:**
  1. A closing message to the hub (id, final count, worktree removed, claims released).
  2. A last message to Alex saying it is done and nothing else is coming, which ends with: rename the tab
     "Done …", then close the tab.
- **Switchboard releases a chat only on a title starting "Done" or containing "(handed off)":** bridge-core.js:745-746,
  status.ahk:191-193. A title with "Not done" simply removed stays tied to the tile.
- **Cost:** stale tiles, and posts to a finished chat.

Recommendation: DL R7 everywhere.
Decision (Dec 7): The decision log's closing rule applies everywhere: a closing message to the hub, then a last
message to Alex that ends with "rename the tab Done …, then close the tab".
Decision (Dec 7, second): A build thread sends its closing message to the hub and waits for the hub's reply. Only
then does it give Alex its last message: rename the chat "Done …", then close its browser tab. Say "rename the
chat", never "rename the tab". A solo thread has no hub, so it closes straight to Alex. This sits with the rule that
a build thread closes only when the hub says so.

### C5. Chat title format
- **cli:689-690:** "'Not done', then the project code and a few words, e.g. 'Not done overwatch-q4n Overwatch'".
- **sfw:187-188:** "Not done ti_job_filter-x4k Job filter".
- **sfd:20-22:** "Not done <code> <Client> <few words>".
- **DL R6:** status, words, project tag, thread code, as in "Not done Run pages fixes SB3 sb3_runpages-w4p". The
  status words are Not done, Paused, Moved and Done.
- Switchboard finds the code anywhere in a title, with spaces and underscores read alike (status.ahk:1230), so
  DL R6's order works. Paused and Moved are M4.

Recommendation: DL R6.
Decision (Dec 7): The chat name is a status word, a few words, then the thread code, with no project tag (per C3).
The status words are Not done, Paused, Moved and Done (M4).

### C6. "Always a worktree" against diagnosis in main
- **cli:667-675 and cli:736-738:** "Every project gets its own worktree, however small the job. Claude never offers
  the main checkout". DL R16 says the same.
- **sfd:34-36:** "No worktree: diagnosis is read-only, in the main folder."
- **HSW:371:** "ActBlue client with a diagnosis thread in main".
- **HSW:348-350:** `gitnewtree --main` binds main for this case.

**Options:**
1. The work model states one exception: read-only diagnosis in a client repo runs in main, because main must match
   production (sfd:26-28).
2. A worktree even for diagnosis.

**Recommendation:** option 1, said once in the work model.
Decision (Dec 6): Every thread works in a worktree, diagnosis threads included. There is no exception for main.
Differs from the recommendation.

### C7. Where status lives
- **DL R17:** status lives in Alfred; progress files keep technical notes only.
- **sfd:183:** "status in Alfred only".
- **cli:1241-1266:** the status line and activity row go in Alfred.
- **Against:**
  - cli:2163 "Progress file is the source of truth for status";
  - cli:1966-1969 and cli:1981 "Mark steps complete in the progress file";
  - cli:1926-1935 and cli:2075-2091, progress templates with `- [ ]` checkboxes;
  - cli:111 bans checkboxes in instructions.

Recommendation: cut the old template (S2), and state DL R17 in the work model. A1 covers the open edge.
Decision (Dec 7): As recommended: S2's cut, and status lives in Alfred (A1).

### C8. Reinstall and the Chrome extension reload
- **cli:88-94:** "A Chrome extension reload goes in the same step as the reinstall … split into two steps, the
  reload gets skipped."
- **DL R12:** use Switchboard's own Reinstall, with `install.ps1` only as the fallback.
- **HSW:330-341:** the tray's "Reinstall Switchboard…" runs the check, then the install. "A new commit makes the
  extension reload itself, then each idle claude.ai tab".
- **SR:78:** "Every change under extension/ needs a reinstall; never say an extension reload alone is enough". This
  agrees with both.
- No skill mentions the tray Reinstall or the fallback.

Recommendation: DL R12 in the work model, and cli's line replaced by a pointer.
Decision (Dec 7): As recommended.

### C9. How a skill change is made
- **cli:538-548:** "To change one, have the CLI edit that file … Once the change has landed in main (a
  checkpoint), Claude offers it with the `propose_skills` tool". cli:261-264 says the same.
- **ow:100 and ow:336** offer `propose_skills` too.
- **DL R11:** a skill change is a set of planned project steps:
  1. the repo copy, edited in a worktree;
  2. a cold review;
  3. a validation run;
  4. a checkpoint to main;
  5. then the skill card, from main.
  Never a card from a passing comment.
- **Evidence the old rule was broken:** SRC1 and SRC2 hold account text that no repo commit ever held.

Recommendation: DL R11 in the work model; cli and ow point to it.
Decision (Dec 7): As recommended (G14).

### C10. What the project report counts, and which waits it shows
- **ow:157:** "Each task shows its CLI step numbers"; ow:163-165 totals in tasks and steps; ow:167 hours later.
- **DL R9:** counts are turns, with the step range beside them.
- **ow:159:** "'Waits on' names task ids", meaning every wait.
- **DL R9:** a wait is shown only when it crosses threads or comes from outside.
- **ow:146:** "a blank cell means that thread is waiting". DL R9 agrees.

Recommendation: DL R9. Turns are counted as A10 settles.
Decision (Dec 7): As recommended. Turns are counted as A10 settles.

### C11. Lettered phases and task ids in another shape
- **7b:1:** "Switchboard 3.0 phase 7b".
- **7b:3:** "sb3_runpages-w4p (alfred-v5, 7b.1) and the switchboard 7b.2 thread".
- **Commit ef23bed:** "6.pg2 plan: … split into 6.pg2a, b, c".
- **progress-sb3_pages-h6v.md:3:** "Phase A".
- **DL R2:** phases are numbered and never lettered; ids are phase, dot, initials, number (7.fx2). ow:155 already
  says this.

Recommendation: DL R2 from now on. History isn't renamed.
Decision (Dec 7): As recommended.

### C12. Whole steps against fractional steps
- **DL R2:** steps and turns are whole numbers.
- **Against:** switchboard `docs/progress-sb3_plumbing-n7c.md:40` "Agreed 42.25 … the idle fix 0.25 … the Wrong
  window clear 0.1", and :59.
- No skill says whole numbers.

Recommendation: state it in the work model; don't touch history.
Decision (Dec 7): As recommended.

### C13. One prompt per step, but no rule on when a hub may prompt
- **cli:286-290:** "Never write a CLI prompt while waiting on another thread … Owing an answer is different."
- **DL R3:** a task ending in a decision or verdict belongs to the hub, which may have no CLI of its own.
- cli never says whether a hub runs CLI steps.

Recommendation: the work model says whether hubs have a CLI (cli:443 implies not; sf-cold-review shows the hub
recording reviews).
Decision (Dec 6): A hub never runs build tasks. A Project run as one thread (a solo thread) has no hub, and that
thread does both. This chat finishes phase 1. Then a fresh hub and a separate alfred-v5 build thread take phases
2 to 4.

---

## 4. Ambiguities

### A1. Status in Alfred, but the next step's scope in the progress file
- **DL R17** puts status in Alfred. An older decision-log note said status stays in progress files until Alfred can
  store phases and tasks.
- **SR:51 and cli:365** make the progress file the source of the next step's scope block.
- Two readers would disagree on whether "next step" and the task list are status or technical notes.

Recommendation: the progress file keeps the scope blocks and the timing log (technical); Alfred keeps where the work
stands and what's next. The older note is retired once Alfred stores phases and tasks.
Decision (Dec 6): The progress file keeps each step's scope and the timing log, which are technical notes. Where the
work stands and what comes next live in Alfred.

### A2. Report length
- **SR:79:** "Reports: 25 lines at most".
- Plan and audit prompts ask for more (this project's s1; this step's "ten that matter most").
- Nothing says which wins.

Recommendation: an explicit request in the step prompt wins, and the report says so in one line. Or the cap could
exclude plan steps.
Decision (Dec 6): A length set in a step's prompt overrides the 25-line report cap, and the report says so in one
line.

### A3. "Fast track prompt"
- tp:75-76 and ow:389 use it.
- projects.json has a Fast track lane.
- cli:663-665 says not to make a standing "Fast track" Project.
- What a Fast track prompt is (its own Project? a lane? a single prompt in main?) is defined nowhere.

Recommendation: define it once in the work model: an urgent fix, as its own Project and thread, in the Fast track
lane. Or drop the term.
Decision (Dec 5, changed Dec 6, worded Dec 7): Fast track is a portfolio lane, like Main and Side road.
Switchboard's dropped lane setting only reused the same names. "A Fast track prompt" becomes work in the Fast track
lane. cli-workflow's rule against a standing catch-all Project is dropped. Differs from the recommendation.

### A4. Can a slice be one fix?
- **sfd:131-132:** "one slice for a batch approved together, a slice each when approvals come apart".
- **DL R2:** a slice is never smaller than a phase.
- Is one fix a phase of the engagement Project, or a Project of its own?

Recommendation: each fix is a phase of the engagement Project, and slices list those phases.
Decision (Dec 5): As T7.

### A5. "project code" in prose, or the `project_code` field?
- cli:1247-1248 "found … by its `project_code`" and ow:109-116 use the field.
- Prose uses "project code" for the whole thread code (T1).
- After T1, a reader can't tell whether a sentence means the field or a thread.

Recommendation: field names only in backticks (DL R18); prose says "thread code".
Decision (Dec 6): In prose, "project code" means only the Project's code. The `project_code` field holds exactly that,
written in backticks. A thread's code is always called the "thread code".

### A6. What counts as "waiting on another thread"
- **cli:286-288:** waiting means a sent message "marked 'Response required' that hasn't been answered, or has been
  told a reply or note is coming".
- Messages have no ids in any skill (G8), so "has it been answered?" is a judgment call.

Recommendation: settle it with message ids (DL R8); an answer cites the id it answers.
Decision (Dec 6): Settled by message ids. An answer names the id of the message it answers.

### A7. Register the thread with `sb project add`, or not?
- **sfw:189-191 and sfd:29-36:** register (client work).
- **cli:** no mention for alfred-v5.
- **The start check:** a red row until registered (start-check.mjs:53-55).
- In s1, Part F found that only two alfred-v5 threads were ever registered.

Recommendation: the work model says "register every thread (gitnewtree with `--client`)", or "alfred-v5 threads
need not register", and the start check is made to agree.
Decision (Dec 6): Every thread is registered, and gitnewtree will do it automatically (Switchboard Project
Tracking, inbox 89e27ce8). Until then, the skills keep today's practice, and the start check's red row for an
unregistered alfred-v5 thread is a known gap.

### A8. Phase and slice mixed in the closeout
- **cli:497-503:** "If the group still has other slices that are planned or paused … the later phases still belong
  to it". A Project can have later phases with no slices (no portfolio).

Recommendation: say "other phases still to do"; slices are checked separately (1c).
Decision (Dec 6): Project closeout says "other phases still to do" and reads them from the plan (the project doc,
until Alfred stores phases). It never asks Alex. The code half is filed for Project Tracking (inbox cd159ea3).

### A9. The prompt sent to sfw for data-run reporting
- **sfw:496-497:** "Prompt, report and step-format rules are in cli-workflow."
- **DL R19** cuts cli's data-run section to a pointer.
- Cutting both leaves the pointers pointing at each other.

Recommendation: the cut and the new home land together: Data Runs v3 writes the new rules in sfw, and cli points
there.
Decision (Dec 6): cli-workflow's data-run text becomes a pointer to salesforce-workflow before Data Runs v3 writes
the new text there, and the pointer says that text is being rewritten. This is accepted because of C1. Differs from
the recommendation (which had the cut and the new home land together).

### A10. How to count a turn
- **DL R2:** a turn is anything that needs work from Alex.
- Nothing says how a click on a link, a test part, a decision or a paste is counted, or whether a reply that asks
  for three things is one turn.

Recommendation: one turn per reply that gives Alex any action, whatever its size.
Decision (Dec 6): One turn per reply that gives Alex any action. A reply gives at most 3 tests and at most 5 numbered
items in all, tests and to-dos together. Each test checks one thing. Several checks or actions are never bundled
into one test or to-do to stay under the cap.

---

## 5. Stale lines

### S1. cli's Salesforce data-run section teaches retired links
- cli:1149-1202 and the result lines at cli:1106-1113 (`dataop …`, `datawrite …`) teach retired links.
- cli:1182: "v1's `sf_dataop` stays … until s9 retires it". Whose s9 is unnamed.
- sfw:498-501 says they are retired.
- DL R19: cut to a pointer. See C1.
Decision (Dec 6): Fixed in phase 2 (cli-workflow): the pointer described in A9.

### S2. cli's old "Skill Workflow" templates and examples, cli:1775-2164 (390 lines)
They predate the plan-first flow (cli:751-788):
- cli:1914-1919 "Create a `technical-spec.md`";
- cli:1926-1935 and cli:2075-2091, checkbox progress files;
- cli:1966-1972 "Wait for verification before proceeding";
- cli:2029 "Window: the main checkout";
- cli:2128 "Wait for my verification before proceeding to the next step";
- cli:2143 "Ask for current state … share the current technical spec";
- cli:2163 "Progress file is the source of truth for status";
- the dark-mode and MIDI examples.

Recommendation: cut to the two live templates.
Decision (Dec 6): Fixed in phase 2 (cli-workflow): cut to the two live templates, with the cold review confirming
that nothing still in use goes.

### S3. cli:644-650's example "Window: the main checkout"
It sits under "Say which window", against cli:736-738 "Always a worktree". Recommendation: a worktree example.
Decision (Dec 6): Fixed in phase 2 (cli-workflow) with a worktree example.

### S4. cli:1850-1853 says the git commands "live in alfred-v5's `scripts/`"
They live in `%LOCALAPPDATA%\Switchboard`, with their code in the switchboard repo (CL:8-13).
Decision (Dec 6): Fixed in phase 2 (cli-workflow): the text will say the git commands live in
%LOCALAPPDATA%\Switchboard.

### S5. cli:1590's example path is gone
The example gives `C:\Users\Alex\projects\alfred-v5\.claude\hooks\claims-guard.mjs`. alfred-v5 has no
`.claude/hooks` folder; the hooks are Switchboard's.
Decision (Dec 6): Fixed in phase 2 (cli-workflow): the dead hook path is replaced.

### S6. Old command forms in printed text
- clip.mjs:660-661: "Every report ends with 'Scope vs changes' (node scripts/clip.mjs --scope)". SR:51 says
  `clip.cmd --scope`.
- prompt-check.mjs:366: `node scripts/claims.mjs bind`. SR:17 says `claims.cmd bind`.
- These are in the switchboard repo.
Decision (Dec 6): Phase 4's switchboard-repo thread fixes them.

### S7. SC carries alfred-v5's rules
- SC:51-62: Step 0 with `scripts/prebuild.js` and "the SAM tests", both alfred-v5 things.
- SC:52: `node claims/claims.mjs status`, where SR:16 says `claims.cmd status`.
- SC:346-449: alfred-v5's SQL rules (supabase/migrations, sql-queue).
- These copies drift from CL. Recommendation: SC keeps only switchboard's own rules.
Decision (Dec 6): Phase 4's switchboard-repo thread fixes them.

### S8. Read levels and the PRODUCTION FULL DATA banner
- sfd:39, sfd:168, sfd:176-178 and sfw:658-707 still describe read levels and the banner, as does RM:329.
- 7b revision 2 removed them (7b:5), and the sb3_runpages-w4p branch already rewrites both skills.
- These lines go stale when that branch lands. They are another thread's to fix.
Decision (Dec 6): Done by sb3_runpages-w4p (shipped Dec 6 in 2026-12-06a). Phase 3 confirms.

### S9. Old skill copies in idle worktrees
- warren_buffet_p4-r6d (claims 19 days old) carries cli 11-12a, sfw 11-12b and ow 11-13a.
- A thread working there would read old rules.
- Recommendation: note it. The fix is that thread's gitsync or Finish.
Decision (Dec 6): A thread that resumes after a pause runs gitsync before its first step.

### S10. Dated references to Switchboard phases
- sfw:273: "refuses click-tier changes until Switchboard's Phase 5".
- sfw:593: "Two gaps, fixed in Switchboard 3.0's phase 7".
- Whether either still holds needs checking against Switchboard today.
Decision (Dec 6): Phase 3 checks both lines against today's Switchboard before cutting them.

---

## 6. Gaps: agreed rules that no source states

Recommendation for all: the new skill `.claude/skills/work-model/SKILL.md` (1.wm3), with cli, sfw, sfd and ow
pointing to it. Exceptions are named.

| Id | Agreed rule not yet in any file | Nearest text today | Where it should live |
|---|---|---|---|
| G1 | DL R1: Project means only the Alfred Project; thread and thread code defined | none (the Nov 30 rule had no file home) | work model; a glossary pointer in CL (4.wm1) |
| G2 | DL R2: portfolio, lane, slice, project, phase, task, step, in that order. A phase is numbered, named, ends with the code working, says what it waits on, may run in parallel. A task ends with a commit on the thread's branch. Steps and turns are whole numbers | ow:158 (phase in a slice), ow:155 (task ids) | work model |
| G3 | DL R3: one thread or a hub plus threads, decided at the start and re-checked each phase; commits belong to the build thread, decisions to the hub; a thread lives a phase and earns its place with about five steps; threads may share a repo, and claims decide | cli:442-454 (a build thread closes itself) | work model |
| G4 | DL R4: sizing before shaping; an exploration (audit) thread at start or at a phase close | none | work model |
| G5 | DL R5: the hub's limit (design doc plus decision log about 50,000 characters); over about 80 steps, or the estimate up by half, means a decision with Alex | none | work model; Overwatch could flag it (ow Projects) |
| G6 | DL R6's status words Paused and Moved | none (Switchboard knows only Done, Not done and "(handed off)", M4) | work model; Switchboard code in its repo |
| G7 | DL R7's closing message to the hub (id, final count, worktree removed, claims released) and the last message to Alex | cli:446 "reports to the hub and waits" | work model; cli closeout points to it |
| G8 | DL R8: message ids, thread code + m + number + version letter | 7b:5 and 7b:9 use `switchboard3_design-g2x-m1`, with no version letter | work model |
| G9 | DL R10: a three-line header (phase; task; step and turns) on every reply to "cli" or "COM" | none | cli return leg, defined in the work model |
| G10 | DL R13: the hub keeps the decision log and moves early (every phase close, after a run of big reports) | none | work model |
| G11 | DL R14: "cli", "com" and "COM" all fetch reports, and later thread messages | cli:3 and cli:1205-1206 name only "cli" | cli description and return leg |
| G12 | DL R15: no heartbeats, polling or repeating checks; a one-off wake-up is fine | HSW:21-22 covers Switchboard's own timers only | work model |
| G13 | DL R18: only the words change; code and field names stay | none | work model, one line |
| G14 | DL R11's cold review and validation run for a skill change, and "never a card from a passing comment" | cli:538-548 (part) | work model |
| G15 | DL R9: counts in turns with the step range beside | ow:157-165 counts steps | ow, with the definition in the work model |
| G16 | A glossary or pointer in alfred-v5's CLAUDE.md | none (CL has no glossary) | CL (4.wm1) |
| G17 | The prompt guard's "override:" escape (prompt-check.mjs:272-273 and :365) | no skill or rule mentions it | work model or cli, one line, so the escape isn't found by accident |

Decision (Dec 6), for every row:
- **Home.** The home of G1 to G16 is the work model skill (1.wm3). Two exceptions: G11 belongs in cli-workflow's
  description and its report handling, and G16 belongs in phase 4 (4.wm1).
- **G2, corrected.** Planning and work are two lines. Planning is portfolio, lane, slice. Work is Project, phase,
  task, step, with turns counted beside steps.
- **G5, corrected.** The limits are the Dec 6 size limits in section 8, not the 50,000-character hub limit.
- **G6.** The code half goes to Switchboard Console.
- **G9 and G11.** "cli" and "com" fetch in any letter case.
- **G12, corrected.** There are no continuous (24/7) heartbeats or polling across a network. Anything that crosses
  the network repeatedly has a clear start and end, and is highlighted to Alex. A repeating check that stays on
  Alex's computer is not covered.
- **G13.** Code and field names that don't match the glossary are fixed in Project Tracking, after a full search
  (inbox 4b9e4991).
- **G17.** The work model states that the prompt guard's "override:" escape exists, that only Alex types it, and that
  a thread never writes it into a prompt unless he asks for it in that reply. Switchboard Console gets two items: the
  tile turns bright pink while an override prompt runs, and a test of what happens when an override turn ends
  (inbox 7e0cce7b).

---

## 7. Guard and message text

### M1. The start check says "project" for a thread
start-check.mjs:53-55: "Project registered", "`<code>` is an open project for `<repo>`", "closed in projects.json —
start under a new project code". DL R18 keeps the command and file names, but these are words Alex reads.
Recommendation: "Thread registered", "start under a new thread code", in the switchboard repo.
Decision (Dec 7): Phase 4's switchboard-repo thread rewords it to "thread" and "thread code".

### M2. The printed shared rules use "project code" and "the project's … progress files"
SR:15-23 ("The thread protocol"), :17 "A worktree's project code is its folder name", :21 "the project's spec and
progress files". This text is printed at the start of every session, so it teaches the old words most often.
Recommendation: reword in the switchboard repo once T1 and T2 are decided.
Decision (Dec 7): Phase 4's switchboard-repo thread rewords it to "thread" and "thread code".

### M3. The prompt guard's words
prompt-check.mjs:271 "with no project set"; :283-289 and :357-366 "main's project is unchanged", plus the stale
`node scripts/claims.mjs bind` (S6). Recommendation: "with no thread set", "main's thread is unchanged",
`claims.cmd bind`.
Decision (Dec 7): Phase 4's switchboard-repo thread rewords it to "thread" and "thread code".

### M4. Title status words in Switchboard's code
bridge-core.js:745-746 and status.ahk:191-194 know three markers:
- "Done …" releases the chat;
- "Not done …" marks the live chat;
- "(handed off)" releases it.

DL R6's "Paused" and "Moved" aren't recognised, and "(handed off)" is a marker DL R6 doesn't list. Under the
current code, a "Moved …" chat with the code stays an open candidate. Recommendation: decide whether Moved
releases, like "(handed off)", and whether Paused keeps the tile tied; then align the code and DL R6.
Decision (Dec 7, reworded Dec 7): When a chat is renamed "Moved …", Switchboard stops linking the thread code to
that chat and links it to the chat that replaced it. The thread keeps its code. The only change Alex makes is the
status word, Not done to Moved. "(handed off)" retires in favour of Moved. "Paused" keeps the chat tied to its thread, with its tile shown as paused. The code change goes
to Switchboard Console.

### M5. The three claims-guard refusals from s1
They were refused, never retried in the shell. Alex logged them as a bug. Reading with Glob, Grep and wc instead
was confirmed fine.
1. **An inline script that only read files:** a `python -c` that counted characters in files under
   `C:\Users\Alex\projects`. Refused as "would change files outside it … writes via: code it can't read".
2. **A command substitution inside echo:** `$(…)` building a summary line. Refused as "its command is a variable
   or substitution ($cmd args): the guard can't tell what it runs".
3. **A path containing "sf-diagnose":** inside `$(grep … sf-diagnose/SKILL.md | wc -l)`. Refused by the
   Salesforce guard as "a command started indirectly in a command that names sf or an sf topic". The folder name
   was read as an sf command.

Decision (Dec 7): Stays on Alex's bug item 90c422df, for the folded Switchboard Project. It is code outside this
Project.

### M6. The plan guard and clip state the report ending as SR does
plan-guard.mjs:60-66 and clip.mjs:227 agree with SR:50-51. The one exception is clip.mjs:660's old command
(S6). No finding beyond S6.
Decision (Dec 7): Nothing beyond S6.

---

## 8. Decided outside the findings

For 1.wm3 to build from.

- **Size limits.** A project doc is at most 15,000 characters and a phase doc at most 25,000. A phase is at most
  about 80 steps. An estimate that grows by half again means a decision with Alex. Going over a limit means a split.
- **What a Project is.** A Project is whatever bundle of work Alex chooses. Its size limits, not its subject, decide
  when it splits.
- **Solo thread (reworded Dec 7).** A Project, or one of its phases, runs as a solo thread only if its work is in
  one repo, nothing obviously gains from about five CLI steps that could run in parallel, and it is at most 25 CLI
  steps. It is decided per phase. A solo phase inside a Project whose other phases have a hub is allowed; this
  chat's phase 1 is one.
- **Closing a thread (Dec 7).** See C4's second decision: a build thread closes to the hub and waits for its reply;
  a solo thread closes straight to Alex. Alex renames the chat, never "the tab".
- **Tasks (Dec 7).** A task ends with something you can check: a commit when it changed files, otherwise a
  recorded outcome (a decision, a verdict or a test result) in the thread's report. A walk is a task like any
  other.
- **Who owns tasks (Dec 7).** Tasks that change files belong to the build thread that owns them. A build thread may
  also run outcome tasks on its own work, such as a test or a paper walk. A hub runs only outcome tasks and never
  changes files.
- **Client work sessions (Dec 7).** "Stop during a client work session" is not a general rule. It protected
  Switchboard installs, and goes to Switchboard's own install rules in phase 4.
- **Message ledger (Dec 7).** A thread ends a reply with a "Message ledger" when, and only when, that reply writes a
  message to another thread. It has three lines in this order: "Waiting for you to paste", "I owe" and "Expected
  back", each "Nothing" when empty. It is the last thing in the reply, for reading only, never in a copy box, and
  sits just above a prompt and Send link that must end the reply. It shows the state after the reply, names
  messages by id and threads by chat name without the status word, and "Expected back" doubles as the no-stacking
  check. Purpose: Alex can see whether he and the thread still need to talk, or the thread is now waiting on others.
- **Message versions (Dec 7).** An unsent message that is revised keeps its number and takes the next letter (m1a,
  then m1b). A sent message is never revised; a correction is a new message that names it.
- **Wording fixes (Dec 7).** A3 now says "portfolio lane"; M4 is reworded so the thread keeps its code; T3's
  "(C10, A13)" is fixed to "(C10, A10)".
- **Skills count against the reading budget.** Every skill a thread loads counts.
- **One home for each kind of thing.**
  - The work model skill holds every general rule.
  - The project doc says what the Project is.
  - A phase doc says what one phase builds.
  - The decision log says why things changed, and is never the only home of a rule.
  - Counts and status live in Alfred records.
  - The repo progress file holds technical notes.
  - Registers are temporary.
  - Claude memory is never a rule's home.
- **A decision record** has a one-line decision (the part that loads into a hub), a longer context, and the thread
  that made it.
- **Where the docs will live.** Alfred will store the project doc and the phase docs, with a tool the CLI can call
  (Project Tracking). Until then, the claude.ai Project doc is the only copy, and each prompt carries the parts a
  step needs.
- **Lanes.** Phases of one Project may sit in different lanes. Slices place them.
- **Phase order for this Project:** 1, 2, 4, 3, 5. Phase 3 waits on Data Runs v3's task 4.sk1, so
  salesforce-workflow is rewritten only once.
- **The Switchboard Projects fold into one** at the end of Data Runs v3's phase 2.
