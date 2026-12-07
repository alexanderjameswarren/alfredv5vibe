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

## s5 (2.cw3 step 3b): judgment edits
Line numbers are in today's files.

**cli-workflow, version 2026-12-07a:**
- **S1:** "Salesforce data runs" (:976) is a pointer to salesforce-workflow's "Data operations", noting that Data Runs v3 is rewriting it. The prediction card and Diagnosis Apex bullets were kept here on the belief that salesforce-workflow has neither. That was wrong: it has both ("Checks outside a data run: the prediction card" and "Diagnosis scripts"), and s7 cut both bullets to pointers. The dataop/datawrite result lines under "What comes back" became a one-line pointer.
- **S2:** "Skill Workflow" to the end of the file became "Templates: the CLI prompt and the progress file" (:1564). Removed:
  - Step 1 Assess Complexity;
  - Step 2 Handle Manual Prerequisites, kept as a 7-line "Manual prerequisites first" paragraph under Platform-layer, with the CONFORMANT-before-TypeScript rule;
  - Step 3's no-commit paragraphs (now a pointer to WM §11), including the "also the rule in CLAUDE.md" line;
  - For Simple Changes and For Complex Changes: the technical spec, the checkbox progress file and both prompt templates, merged into one prompt template;
  - Step 4 Present to User;
  - Example Outputs: Example 1 (dark mode) and Example 2 (MIDI);
  - Integration with Existing Work;
  - Common Patterns (Python, React, General Best Practices).
- **S3:** the "Window:" example is now "the jobs-ax4 worktree".
- **S4:** "Alex's commands" (:620) and the templates say the commands live in %LOCALAPPDATA%\Switchboard\bin.
- **S5:** the path is now C:\Users\Alex\AppData\Local\Switchboard\hooks\claims-guard.mjs, which exists.
- **Closeout** (:309) is rewritten:
  - It points to WM §10 and to §4 (unsure of a hub? ask Alex).
  - The build-thread close has the hub message, the wait, then rename and close the tab. 3a's sentence is kept word for word.
  - Project closeout reads the phases from the plan; "other phases still to do"; the slice is marked done only if all its phases are done.
  - The second reply renames "Not done" to "Done", adds to-do 4 (close the browser tab), and drops main.
- **Reply format** (:991): cli and com in any case, the header pointer, the ledger pointer, and the length override. The description is updated.
- **The six places the work model wins:**
  - the chat-name order (step 1);
  - thread code;
  - new thread, new code; a moved chat keeps its code;
  - wait for the hub;
  - the name about 18 characters or fewer;
  - no main exception. This removed the "For main, gitpush main finish" paragraph and the closeout's main lines.
- **Terms:**
  - Headings are now "Closing out a thread and a Project", "The thread code", "Starting a new thread", "A new thread's first two prompts", "One chat per thread" and "Platform-layer work".
  - "the step format" is now "the instruction format".
  - "(top of this skill)" now points to work-model's "The instruction format".
  - The return leg had only term fixes (3 places).
- **Registration:** gitnewtree by link now names `client` (start-up step 3, Git by link 1).

**work-model, version 2026-12-07d:**
- **Term fixes in the moved text:**
  - "this skill" (3 places) now reads "every skill that loads the work model", "a thread", and "any skill's rules, the work model's included";
  - "project" meaning a thread, in Overwatch and friction, became thread or work;
  - "step" for Alex's items became item, to-do or test, including the heading "Check before you write a to-do or test";
  - the §13 registration line was rewritten.
- **§6:** "One thing to carry" and "Which messages need a reply".
- **§4:** "All CLI work belongs to an Alfred Project", and an unsure thread asks Alex.
- **§10:** "The hub's phase close" (six duties, plus the group at closeout).
- **Registration:** §4 is narrowed to threads started without a client-naming gitnewtree link.

**gitnewtree by link (B4):** it registers the thread when the link names `client`:
- switchboard helper/lib/core.mjs:196-208 passes `--client` (and `--lane`) to gitnewtree;
- git/git-new-worktree.mjs:258-272 `register()` runs `sb project add <code> --client <c> --repo <root> --lane <lane>`, and leaves an existing projects.json entry alone; it is called at :457, and at :310 for `--main`;
- the lane defaults to Main (:376);
- alfred-v5 supabase/functions/_shared/tools/switchboard.ts:168-169 and :247-251 accept `client` and `lane`;
- the installed copies match the repo.

**Sizes:**
| Skill | Before | After |
|---|---|---|
| cli-workflow | 1,971 lines, 93,790 characters | 1,644 lines, 82,055 characters |
| work-model | 515 lines, 30,238 characters | 545 lines, 32,536 characters |

## Final line map (cli-workflow, 1,643 lines)
| Section | Lines |
|---|---|
| Run tags | :35-123 |
| Closeout | :309-413 |
| The thread code | :442 |
| Starting a new thread | :504-581 |
| First two prompts | :582-619 |
| Alex's commands | :620 |
| Git by link | :675 |
| The six shapes | :751-842 |
| Salesforce data runs | :976-990 |
| Getting the report back | :991-1042 |
| The return leg | :1048-1533 |
| Platform-layer | :1534 |
| Templates | :1564-1643 |

**Cut candidates for phase 5 (outside the return leg):**
- **The six shapes** (:751-842, 92 lines). The git-link flow is the norm, and the terminal examples could shrink to one.
- **Run tags** (:35-123, 89 lines). The ✅/❌ table (16 lines), "Old tags" and "Why the thread code" could shrink.
- **The database step** (:856-901, 46 lines) and **SQL goes through the queue** (:902-944, 43 lines). Much of both repeats alfred-v5's CLAUDE.md.
- **Which gitpush mode** (:633-674, 42 lines). It overlaps the "Alex's commands" table.
- **Claims are never released** (:956-975, 20 lines). It repeats the Switchboard rules.
- **"Changing a skill"** (:414-424). It repeats "Nothing travels by hand" (:131-134) and WM §11.
- **Closeout** (:309-413). Its terminal fallback and example could shrink.

## s7 (2.cw4 fix step): cold review fixes
Scope of this step: update .claude/skills/cli-workflow/SKILL.md, .claude/skills/work-model/SKILL.md, docs/progress-cli_rewrite-j5v.md; nothing else.
- The 14 approved fixes are made. The versions are cli-workflow 2026-12-07b and work-model 2026-12-07e.
- Fix 1: both salesforce-workflow headings exist in the account copy (:591, :627) and in the repo copy (:605, :642), so both bullets are now pointers.
- Fix 4: "item" (the work model's generic word) is used where "test" would repeat itself. Old :1205, now :1199 ("when a step must be tested on the phone"), is left as it is, because it means the CLI's change.
- Lines and bytes: cli-workflow went from 1,644 / 82,055 to 1,645 / 82,303; work-model went from 545 / 32,536 to 542 / 32,504.
- Left for the hub: the pointer cut dropped "In a testing step, Alex's feedback is the card's PASS or FAIL, never a raw number to compare", and salesforce-workflow doesn't have that sentence. Five more uses of "step" mean one of Alex's items: cli :181, :335, :524, :692, :700. At cli :1603, "project and phase docs" should say "Project". In WM :137-138, "keep short" now appears twice.

## Timing log
- s1 (plan): 10:39:51-10:41:07
- s2 (merge): 10:55:03-10:56:19
- s3 (2.cw2 moves): 11:03:57-11:07:25. Review subagent: PASS. Noted for 3b: Known gaps' registration line
  (WM :507-508), and "(top of this skill)" at cli :746 and :1641.
- s4 (2.cw3 step 3a): 11:13:28-11:16:30. Review subagent: one FAIL (the build thread's Finish link had been
  removed), which was restored; every other check passed.
- s5 (2.cw3 step 3b): 11:41:00-11:49:48. Review subagent: PASS on all 13 checks.
  - Fixed after the review: the template's "stop and ask" line, and the Task line marked optional.
  - Left for the cold review:
    - the moved text's "this skill" fixes widen three rules' scope;
    - WM's "Check before" example uses the old chat-name shape and the terminal Finish;
    - the return leg still says "step" for Alex's items;
    - salesforce-workflow :191 and :383 point to the old cli headings.
- s6 (2.cw4 cold review): 13:48:20-13:51:30
- s8 (2.cw4 validation run): 14:46:02-14:47:10. In WM §5's Thread name entry, the run-tag cap and the name-length sentence are joined, so the cap reads as the reason; WM is now 2026-12-07f. Review subagent: PASS. The validation notes are in the report: the "cold review checklist" is not defined anywhere, and nothing says what to write in "Next step's scope" when there is no next step.
- s7b (2.cw4 fix follow-up): 14:10:55-14:12:10, the review's four leftovers. Review subagent: PASS. The prediction card sentence is restored under its pointer as "In a test, …". "step" became "to-do" at cli :181, :335, :524, :692, :700. "Project" is capitalised at cli :1603. Work-model's Thread name entry says "keep … short" once.
- s7 (2.cw4 fix step): 14:05:19-14:09:30. Review subagent: PASS. It found one lost sentence and five more uses of "step", both left for the hub.
