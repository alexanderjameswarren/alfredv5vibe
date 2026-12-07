# Progress notes: Switchboard Work Model and Skills (sb_workmodel-k3t)

Technical notes only. Status lives in Alfred (the Project's plan and status line). The register of findings is
docs/sb_workmodel-k3t-register.md.

## Phases and tasks (provisional names)

| Phase | Task | What | Files | Steps (est.) |
|---|---|---|---|---|
| 1 Audit and work model | 1.wm1 | plan and inventory (read-only) | none | 1 |
| | 1.wm2 | the register, then Alex's decisions | docs/sb_workmodel-k3t-register.md | 2 |
| | 1.wm3 | the new work-model skill | .claude/skills/work-model/SKILL.md | 2 |
| 2 cli-workflow | 2.wm1 | merge the account copy in; move shared rules to work-model; cut the data-run section and the old templates | .claude/skills/cli-workflow/SKILL.md | 3 |
| 3 Salesforce skills | 3.wm1 | salesforce-workflow: terms, titles, closing; merge acct 12-03b and the sb3_runpages-w4p 12-05a branch | .claude/skills/salesforce-workflow/SKILL.md (held by sb3_runpages-w4p) | 2 |
| | 3.wm2 | sf-diagnose: starting, hand-off, terms | .claude/skills/sf-diagnose/SKILL.md (held by sb3_runpages-w4p) | 1 |
| 4 Overwatch, glossaries, docs | 4.wm1 | overwatch Projects and portfolio wording; a glossary pointer in .claude/CLAUDE.md; task-prompts:76 | .claude/skills/overwatch/SKILL.md, .claude/CLAUDE.md, .claude/skills/task-prompts/SKILL.md | 2 |
| 5 Final consistency sweep | 5.wm1 | sweep, version bumps, skill cards from main | all of the above | 2 |

Total 15 steps (estimated at s1). Phase order, decided Dec 6: 1, 2, 4, 3, 5. Phase 3 waits on Data Runs v3's 4.sk1.

The register's switchboard-repo findings (S6, S7, M1 to M3) go to phase 4's switchboard-repo thread. C1's SR:56
waits for Data Runs v3. M4's code change, the lane setting (T8) and G17's two items go to Switchboard Console.

## Step timing log

| Step | Run tag | Task | Estimated | Actual |
|---|---|---|---|---|
| s1 | sb_workmodel-k3t-s1-q8vd | 1.wm1 | 20m | 5m50s |
| s2 | sb_workmodel-k3t-s2-n4tc | 1.wm2 | 30m | see the s2 report |
| s3 | sb_workmodel-k3t-s3-w5ke | 1.wm2 | not given | 2m51s |
| s4 | sb_workmodel-k3t-s4-h2qd | 1.wm3 | 20m | 4m04s |
| s5 | sb_workmodel-k3t-s5-p8zn | 1.wm3 | 6m | see the s5 report |

## Notes

- **The account copies are synced locally** at `C:\Users\Alex\.claude\skills\synced\53d2…5b50\<skill>\SKILL.md`.
  Alex's "characters" figures equal those files' byte sizes.
- **Divergence to merge before any edit:** cli-workflow (both sides have unique text under 12-03a) and
  salesforce-workflow (account 12-03b's "named tests only" is in no repo commit). See register SRC1 and SRC2.
- **The register is fully decided** (73 of 73, Dec 5 to 7), with Dec 7 wording fixes to A3, M4, C4, T3 and
  section 8's solo-thread rule (decided per phase).
- **The work-model skill** is `.claude/skills/work-model/SKILL.md`, written at s4 from the register. Left out for
  phase 2 to move in word for word: the copy-box rule, the instruction format and "Check before you write a step".
  Nothing Salesforce- or data-run-specific goes in it.
- **Claims:** this thread holds the register, this file and the work-model skill. salesforce-workflow and sf-diagnose are held by
  sb3_runpages-w4p; waiting requests were recorded at s1. As of s1, the Data Runs v3 skills thread holds nothing.
- **Guard refusals at s1:** three read-only shell commands were refused (register M5). Reading with Glob, Grep and
  wc is confirmed fine.
- **The Nov 30 naming rule had no file home** (register T1).

## Next step's scope (phase 1 close: Alex commits and checkpoints)

- create: nothing
- update: nothing
- delete: nothing
- deploy: nothing
- SQL: none
