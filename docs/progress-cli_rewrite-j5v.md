# cli_rewrite-j5v: technical notes (phase 2 "cli-workflow" of Switchboard Work Model and Skills)

These are technical notes only. Status and counts live in Alfred. The checklist is docs/sb_workmodel-k3t-register.md.

## Sources
- **Base:** `.claude/skills/cli-workflow/SKILL.md`. At s1 it was 2,164 lines and 105,662 bytes, version 2026-12-03a.
- **Account copy (read only):** `C:\Users\Alex\.claude\skills\synced\53d2aa2c-d28e-42fd-82af-10c23a2d7e8c_a774b8c1-5ed8-4188-bcd0-1a796cad5b50\cli-workflow\SKILL.md`. Version 2026-12-03a, 2,212 lines, 107,292 bytes. Re-checked at s2.
- **Target of the moves:** `.claude/skills/work-model/SKILL.md`. Version 2026-12-07b, 289 lines, 17,303 characters.

## s2 merge (SRC1)
Five account-only blocks were merged word for word. Nothing else changed: no version bump, no rewording.

| Block | Account lines | Merged lines |
|---|---|---|
| A "Check before you write a step" | :133-156 | :125-148 |
| B archive exception | :1270-1272 | :1249-1251 |
| C datawrite `failed` wording | :1154-1158 | :1133-1137 |
| E "Switchboard's s9" | :1226 | :1206 |
| D "every query in full…", "the files the run writes to the org" | :1229-1230 | :1207-1209 |

- **Where A sits:** in the same place as in the account copy, after the "Timed actions" bullet and before the step format's "Example:".
- **Main-only text kept:**
  - `sb prod datawrite-link` (:1181-1182);
  - "A Data run v2 production reply" (:1200);
  - "(the CLI may run it; it reads files only)" (:1205);
  - the description's " — " (2.cw3 rewrites the description).
- **Rewrap-only hunks:** :42, :69-73, :310-312, :405-406 and :1109 were left as main has them.
- **Review subagent:** PASS. It found one wording difference outside A-E that predates this step, and it was
  left alone: main :71 reads "START NEW CLAUDE AI THREAD; a paste into any other thread", where the account
  reads "…THREAD. A paste…". s1 had filed it as rewrap only.
- **Size after the merge:** 2,191 lines and 107,382 bytes. Before: 2,164 lines and 105,662 bytes.

## Line map after s2 (merged file, 2,191 lines)
| s1 range | Now | Holds | Notes |
|---|---|---|---|
| :12-148 | :12-172 | the copy-box rule (:12), the step format (:44), Check before (:125) | Moves word for word to the work model in 2.cw2. |
| :160-254 | :184-278 | run tags | Code naming is general. The tag shape and numbering stay in cli. |
| :440-537 | :464-561 | closing out a project | The general closeout is already in WM §9. The Finish-link two-reply flow stays and is rewritten. |
| :558-586 | :582-610 | friction (:582), reading Alex (:599) | General, but **not in the work model yet**. |
| :587-623 | :611-647 | the project code | Code rules are in WM §5. The worktree, owner, hook and `.cmd` names are alfred-v5 specific. |
| :658-788 | :682-812 | starting a new project (:682), the first two prompts (:775) | The prompt-1 and prompt-2 contents stay. |
| :1241-1266 | :1268-1293 | Overwatch status line and activity row | General, but **not in the work model yet**. |

- **S1, the data-run section:** :1173-1227, plus the result lines :1130-1137. It becomes a pointer to salesforce-workflow, noting that Data Runs v3 is rewriting it.
- **S2, Skill Workflow:** :1802-2191. It is cut to the two live templates: the CLI prompt template and the progress-file template.
- **S3, "Window: the main checkout":** :668-674, with the text at :671. It also appears at :2056, inside S2.
- **S4, "alfred-v5's `scripts/`":** :1877-1880.
- **S5, the dead hook path:** :1617.
- **The catch-all Project rule:** :684-689.
- **The return leg:** :1294-1779. The response format is at :1311-1416, and Rules 1-6 at :1469-1779. It is not tightened.

**Gap for 2.cw3:** the friction and Overwatch sections are general, but the work model has neither. Either 2.cw2 moves them too (about 55 lines), or they stay in cli.

## Size estimates (from s1)
| Stage | cli-workflow | work-model |
|---|---|---|
| After the merge | 2,191 lines (measured) | 289 lines |
| After 2.cw2 | about 2,036 lines | about 465 lines, about 28,500 characters; about 520 lines and 32,000 characters if friction and Overwatch also move |
| After 2.cw3 | about 1,280-1,330 lines | |

About 1,240 lines for cli-workflow is reachable only if friction and Overwatch move and the kept templates are tight.

2.cw3 is planned as two steps:
- **3a:** pointer swaps and the catch-all drop.
- **3b:** S1-S5, closeout, reply format, description, version and size.

## Timing log
- s1 (plan): 10:39:51-10:41:07
- s2 (merge): 10:55:03-10:56:19
