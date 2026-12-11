# AGENTS.md — Universal Agent Entry Point

This repository is driven by the **system2specs** methodology: a tiered specification set in `.specs/` plus a git-based multi-agent coordination protocol. Any coding agent (Codex, Claude Code, Cursor, Windsurf, Gemini CLI, Copilot, Antigravity, custom) follows the same rules.

## Read in this order

1. This file.
2. `.specs/_index.md` — file map, profiles, regeneration rules. Parse the whole file table before opening anything else.
3. `.specs/state/current_state.md` — which phase the project is in, what is active.
4. The runbook for your mode (below).

## Which mode am I in?

| Condition | Mode | Runbook |
|---|---|---|
| No git tag `baseline/*` exists, or `current_state.md` says `Phase: planning` | **Plan mode** — turn the goal into approved specs and tasks | `.specs/agents/planning_pipeline.md` |
| A `baseline/*` tag exists and `current_state.md` says `Phase: building` | **Build mode** — claim a task and implement it | `.specs/agents/onboarding.md` then `.specs/agents/lifecycle.md` |
| `current_state.md` says `Phase: releasing` or `Phase: maintaining` | **Release / maintain mode** | `.specs/operations/release_plan.md` · `.specs/state/change_requests.md` |

If the user has just given you a project goal and `.specs/foundation/brief.md` is still a template, you are in **Plan mode**: start at Phase P0 of the planning pipeline in your first reply.

## Golden rules

1. **No code without a claim.** In Build mode you may not edit source files until your claim on a task is confirmed (`.specs/coordination/protocol.md` §3).
2. **Stay inside the Scope boundary.** Edit only files matching the task's `INCLUDED` list. Read anything; write only what is included.
3. **Specs are contracts.** Never edit a spec, contract or ADR silently. Propose a change (`.specs/state/change_requests.md`); wait for approval.
4. **Tests first, never weakened.** Do not delete, skip or loosen a test to make it pass. If a test looks wrong, raise it.
5. **Evidence before "done".** A task is done only when its Completion Evidence file is merged (`.specs/agents/verification.md`).
6. **Write only to your own files:** your message stream, your session file, your task's in-scope files, your task's evidence file. Never edit another agent's files.
7. **Do not invent.** No new requirements, components, packages or environment variables that are not in the specs. Unknowns become assumptions (`.specs/foundation/assumptions.md`) in Plan mode and questions with a recommended default in Build mode.
8. **Ask humans only at gates** (`.specs/agents/human_gates.md`), with a recommended default and what you will do if there is no reply.
9. **Stop and escalate** when a budget is exhausted, the same failure repeats three times, a contract must change, or an action is irreversible or needs real credentials.
10. **Never claim what you did not verify.** Report blocked, partial or uncertain results as such.

## Commands

Project build, test and lint commands are defined once in `.specs/implementation/infrastructure.md` (section "Project commands"). Never hardcode a stack's commands elsewhere.

Optional helper (bash, no dependencies): `bash .specs/tools/specs.sh <check|status|next|claim|release|scope|messages>`. See `.specs/tools/specs.sh --help`.
