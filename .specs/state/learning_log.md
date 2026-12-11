---
role: retrospectives-and-calibration
format: append-only — one entry per slice, milestone or incident
read: at each milestone retrospective and at the start of P0 on a new project of similar type
owner: AI appends · human reviews
updated: YYYY-MM-DD
---

# Learning log

> AI instruction: Phase 10 of the pipeline runs continuously. After every slice and milestone, record the signals below. Use them to calibrate estimates, strengthen validators and improve templates. Changes to this methodology's own prompts, templates or checklists are proposals: record them here and apply them only with human approval.

---

## Slice / milestone entry format

```
## LOG-NNN: [Slice S-NNN | Milestone Mn | Incident]   Date: YYYY-MM-DD
Estimate vs actual: [active hours estimated / actual; elapsed estimated / actual]
First-pass task success: [N of M tasks passed review without revision]
Rework: [count and cause]
Defects found by phase: [planning / implementation / review / verification / production]
Human interventions: [count; which were avoidable and why]
Assumptions confirmed / broken: [A-IDs]
Cost: [tokens or $ per phase, if tracked]
What slowed us: 
What the validators missed: 
Proposed changes: [validator, template, checklist, budget — each with the reason]
```

## Calibration table (update at each milestone)

| Task type | Estimated (median hours) | Actual (median hours) | Ratio | Samples |
|---|---|---|---|---|
| backend CRUD | | | | |
| frontend page | | | | |
| migration | | | | |
| integration | | | | |

Use the ratio to scale future estimates for that task type, and widen ranges where samples are few.

## Reusable knowledge (offer at the next P0)

| Item | Type (ADR / spike result / stack choice / template / lesson) | Applies to project types | Location |
|---|---|---|---|
| | | | |

---

## Entries

*(none yet)*
