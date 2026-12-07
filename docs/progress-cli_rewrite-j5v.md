# cli_rewrite-j5v: technical notes (phase 2 "cli-workflow" of Switchboard Work Model and Skills)

These are technical notes only. Status and counts live in Alfred. The checklist is docs/sb_workmodel-k3t-register.md.

## Sources
- **Base:** `.claude/skills/cli-workflow/SKILL.md`. At s1 it was 2,164 lines and 105,662 bytes, version 2026-12-03a.
- **Account copy (read only):** `C:\Users\Alex\.claude\skills\synced\53d2aa2c-d28e-42fd-82af-10c23a2d7e8c_a774b8c1-5ed8-4188-bcd0-1a796cad5b50\cli-workflow\SKILL.md`. Version 2026-12-03a, 2,212 lines, 107,292 bytes. Re-checked at s2.
- **Target of the moves:** `.claude/skills/work-model/SKILL.md`. Version 2026-12-07b, 289 lines, 17,303 characters.

## s2 merge (SRC1), committed as 48b29b3
Five account-only blocks were merged word for word. Nothing else changed: no version bump, no rewording.

| Block | Account lines | Merged lines (at 48b29b3) |
|---|---|---|
| A "Check before you write a step" | :133-156 | :125-148 |
| B archive exception | :1270-1272 | :1249-1251 |
| C datawrite `failed` wording | :1154-1158 | :1133-1137 |
| E "Switchboard's s9" | :1226 | :1206 |
| D "every query in full…", "the files the run writes to the org" | :1229-1230 | :1207-1209 |

- **Where A sits:** in the same place as in the account copy, after the "Timed actions" bullet and before the step format's "Example:".
- **Main-only text kept:** `sb prod datawrite-link`, "A Data run v2 production reply", "(the CLI may run it; it reads files only)", and the description's " — ".
- **Review subagent:** PASS. One wording difference outside A-E predates the merge and was left alone: main reads "START NEW CLAUDE AI THREAD; a paste", where the account reads "…THREAD. A paste…".
- **Size after the merge:** 2,191 lines and 107,382 bytes.

## s3 (2.cw2): moves into the work model
work-model is now version 2026-12-07c.

**Where each section landed:**
- **A new section, "## 8. Replies to Alex":**
  - "### The copy-box rule (applies to every reply this skill produces)";
  - "### The instruction format", with a new "Caps per reply" block and its "Why:" line, then "#### Check before you write a step" and the Example;
  - "### Friction: log it, and don't fix it yet";
  - "### Reading Alex and the record right".
- **Renumbering:** the old sections 8-12 are now 9-13. The cross-references "(section 12)" became 13 and "(section 8)" became 9.
- **§7 Counting and reporting:** gains "### Overwatch: the status line and the activity row, on every report". §7's old "Per reply" caps paragraph became a one-line pointer to section 8, because the caps now sit with the instruction format.
- **§4 Threads:** the registration paragraph became the start-up registration rule (`sb project add`, in any repo, with the alfred-v5 form; leaving out `--client` fails).
- **cli-workflow:** each moved section is replaced by a pointer under its original heading. "Run tag numbers" stays. The version line is unchanged.

**The a/b/c edits to the moved text:**
- (a) The heading "The step format" became "The instruction format". There is no other "the step format" phrase inside the moved text.
- (b) "See Rule 3b and the before-sending check" became "See cli-workflow's Rule 3b and cli-workflow's before-sending check", rewrapped.
- (b) "(Rule 3)" became "(cli-workflow's Rule 3)".
- (b) "\"Starting a new project\"" became "cli-workflow's \"Starting a new project\"".
- (c) Heading levels: the copy-box rule and the instruction format went from ## to ###; Check before went from ### to ####; Friction, Reading Alex and Overwatch stay ###.

**Term clashes left for 3b and the cold review:**
- "this skill" in the moved text now reads as the work model: the copy-box heading, "Every instruction this skill gives Alex", and "Do not change this skill's rules".
- "project" is used for a thread or a Project: "this project's code", "the status of a project", "where the project stands", "the project has no Project group", and "`project`" as a waiting kind.
- "step" is used for Alex's numbered items throughout the instruction format (register: "to-do or test").
- "CLAUDE THREAD" and "Claude thread" are location labels.

**Outside the moved text and still in cli-workflow:** "the step format" at :365, :746, :1176, :1187, :1220 and :1641. salesforce-workflow :3, :15 and :167 and sf-diagnose :15 also use it. 3a/3b and phase 3 handle them.

**Sizes:**
| Skill | Before | After |
|---|---|---|
| cli-workflow | 2,191 lines, 107,382 characters | 2,000 lines, 95,767 characters |
| work-model | 289 lines, 17,303 characters | 515 lines, 30,238 characters |

## Line map after s3 (cli-workflow, 2,000 lines)
| s1 range | Now | Holds | 3a action |
|---|---|---|---|
| :12-148 | :12-22 | pointers, plus "Run tag numbers" (:20-21) | done |
| :160-254 | :35-129 | run tags | pointer for the general code rules; the tag shape and numbering stay |
| :440-537 | :315-412 | closing out a project | 3b rewrites it; the general part points to WM §10 |
| :558-586 | :433-440 | friction and reading Alex (pointers) | done |
| :587-623 | :441-477 | the project code | pointer to WM §5; keep the alfred-v5 specifics |
| :658-788 | :512-642 | starting a new project (:512), the first two prompts (:605) | pointer for the general part; drop the catch-all rule; keep the prompt contents |
| :1241-1266 | :1098-1102 | Overwatch (pointer) | done |

- **S1, the data-run section:** :1003-1057, plus the result lines :960-967.
- **S2, Skill Workflow:** :1611-2000.
- **S3, "Window: the main checkout":** :498-504, with the text at :501. It also appears at :1865, inside S2.
- **S4, "alfred-v5's `scripts/`":** :1686-1689.
- **S5, the dead hook path:** :1426.
- **The catch-all Project rule:** :514-519.
- **The return leg:** :1103-1588. The response format is at :1120-1225. It is not tightened.

## s4 (2.cw3 step 3a): pointer swap and the catch-all rule dropped
cli-workflow only. Today's ranges matched the s3 map. Line numbers are at 7dc7538.

**Pointers:**
| Lines replaced | Pointer names |
|---|---|
| :63-70 (the run-tag bullet defining `<project-code>`) | WM §5 "Codes and names" |
| :317-325, in part ("When a Project has a hub…never closes the Project", "reports to the hub and waits", "Threads almost always close at the end of a phase…") | WM §10 "Closing" and §4. Kept: the Alfred-tool list, the build thread's own Finish link and rename, and "the hub alone decides…". |
| :455-465 ("Choosing one") | WM §5, and §4 for a moved chat |
| :531-535 (a later phase keeps its original project code) | WM §4 and §5. "Reuses the existing Project group" and the `scope_increase` sentence were kept. |
| :541-544 (step 1, the chat name's shape) | WM §5 |
| :590-592 (step 2, always a worktree) | WM §4 |

**The catch-all rule:** :514-519 was removed, with no pointer.

**Substance differences for 3b (the work model wins):**
- **Chat name order:** cli had "Not done" + code + words; WM §5 has status word + words + thread code.
- **The rename at close:** cli :519 (step 1, kept) says "Closeout's rename removes \"Not done\""; WM uses the status word Done.
- **The code's shape:** cli called `<project>-<thread code>` the "project code"; WM §5 calls it the thread code, and project code means only the Project's code. This still runs through cli's run tags, "The project code" heading and its text, step 1 and 1a.
- **A later phase:** cli said it keeps the original code, and a group holds one `project_code`. WM §4 gives a new thread a new code, and §5 says a Project collects every thread code.
- **How a build thread closes:** cli said Finish link, then rename "Done". WM §10 says a closing message to the hub, wait for its reply, then the last message: rename the chat and close the browser tab.
- **The name's length:** cli preferred a readable snake_case name. WM §5 says keep it short, because of the 40-character cap.
- **Worktree exceptions:** cli said main is used only when Alex asks. WM §4 says there is no exception. The text left at cli :492-493 ("Say which window", outside the ranges) still says this, alongside S3.

**General rules left because the work model lacks them:**
- **"CLI work Claude suggests is a project"** (cli :497-505). Every CLI job gets its own Project group, and a related Project is no reason to fold it in. This may clash with the Dec 6 decision that a Project is whatever bundle Alex chooses.
- **"A thread unsure whether its Project has a hub asks"** (closeout).
- **The hub's closeout duties** (estimate correction, shipped row, slice, final instructions).

**Size:** cli-workflow went from 2,000 lines and 95,767 characters to 1,971 lines and 93,790 characters.

**Review fix:** the review subagent found that the build thread's own close ("closes only when the hub tells it
to… the gitpush Finish link for its own worktree, then the chat rename to \"Done\"") had been removed. That is CLI
mechanics, and it is not in the work model, so it was restored word for word.

## Line map after s4 (cli-workflow, 1,971 lines), for 3b
- **S1, the data-run section:** :974-1028, plus the result lines :931-938.
- **S2, Skill Workflow:** :1582-1971.
- **S3, "Window: the main checkout":** the block at :481-487, with the text at :484. It also appears at :1836, inside S2.
- **S4, "alfred-v5's `scripts/`":** :1657-1660.
- **S5, the dead hook path:** :1397.
- **Closeout:** :309-404. The build thread's paragraph is at :311-322.
- **The return leg:** :1074-1559. The response format is at :1091-1196. It is not tightened.
- **Overwatch pointer:** :1069-1073.
- **"The step format" mentions:** :357, :717, :1147, :1158, :1191 and :1612. "When to Use" at :32 points to "CLI work Claude suggests is a project" (:497).
- **Still conflicting with WM §4:** "main is used only when Alex asks" at :492-493.

## Size estimates
- After 3b: about 1,230-1,280 lines, against a target of about 1,240. S2 alone is about -330.

## Timing log
- s1 (plan): 10:39:51-10:41:07
- s2 (merge): 10:55:03-10:56:19
- s3 (2.cw2 moves): 11:03:57-11:07:25. Review subagent: PASS. Noted for 3b: Known gaps' registration line
  (WM :507-508), and "(top of this skill)" at cli :746 and :1641.
- s4 (2.cw3 step 3a): 11:13:28-11:16:30. Review subagent: one FAIL (the build thread's Finish link had been
  removed), which was restored; every other check passed.
