---
role: requirements-traceability-matrix
format: generated view — regenerate; do not hand-edit rows
read: when assessing the impact of a change, checking coverage, or preparing a release
owner: AI regenerates (planner or verifier)
updated: 2026-12-15
---

# Traceability matrix

**Chain:** Objective → Capability → Story / Rule → Slice → Task → Test → Evidence.

---

## Matrix

| Objective | Capability | Story / Rule | Slice | Tasks | Tests | Done? |
|---|---|---|---|---|---|---|
| OBJ-001, OBJ-005 | CAP-001 | US-001, DR-005, DR-006 | S-000 | TASK-001..TASK-005 | Health integration + CI + smoke E2E | ☑ |
| OBJ-001 | CAP-002 | US-002, US-003, DR-004 | S-001 | TASK-006..TASK-013 | Auth/MFA/RBAC + audit + client auth tests | ☑ |
| OBJ-002 | CAP-003 | US-004, US-005, DR-002 | S-002 | TASK-006, TASK-014, TASK-017 | `WF-001` + FFmpeg worker + publish-blocker tests | ☑ |
| OBJ-001, OBJ-003 | CAP-004 | US-006, DR-001, DR-005 | S-002, S-003 | TASK-006, TASK-016, TASK-018..020 | Playback auth allow/deny + concurrency tests | ☑ |
| OBJ-004 | CAP-005 | US-007, DR-003 | S-002, S-003 | TASK-006, TASK-015, TASK-017..020 | Webhook signature + ledger idempotency tests | ☑ |
| OBJ-003 | CAP-006 | US-008 | S-003 | TASK-017..TASK-020, TASK-022 | Cross-platform browse/checkout/play E2E | ☑ |
| OBJ-005 | CAP-011 | US-001, DR-005 | S-003 | TASK-021 | Backup/restore rehearsal & Prometheus alert checks | ☑ |
| OBJ-003 | CAP-006, CAP-007 | US-008 | S-004 | TASK-024..TASK-029 | Platform hardening, packaging, TV targets & M2 E2E | ☑ |
| OBJ-001..004 | CAP-002, CAP-003, CAP-005, CAP-006 | US-003..005, US-007, US-008 | S-004A | TASK-030..TASK-034 | Admin operational endpoints, UI workflows & live E2E | ☑ |
| OBJ-001..004 | CAP-002..006 | US-003..005, US-007, US-008 | S-004B | TASK-035..TASK-041 | Admin Modules 14 (Admins/Security) -> 1 (Analytics) -> 2 (Content Studio) | ☑ |
| OBJ-001..004 | CAP-001..006 | US-001, US-003..005, US-007, US-008, DR-006 | S-004C | TASK-042..TASK-056 | Admin 3-level rounded unified Sidebar/Sub-Sidebar, centered Dock, compact header/UI, icon Sign Out, zoom/hints motion, `agapeinfosys` Editorial Crimson Dark schema, 6-box OTP, direct Dashboard auth flow, Content DataTable/`Advanced Filter` drawer & `/content/[id]` edit page | ☑ |
| OBJ-001..004 | CAP-003, CAP-006 | US-004, US-005, US-008, DR-001, DR-002, DR-004 | S-004D | TASK-057..TASK-061 | App Experience SDUI Builder, Multi-Page/Nav, Themes/Popups, Rollback & Live E2E | ☑ |
| OBJ-001..004 | CAP-003, CAP-006 | US-004, US-005, US-008, DR-001, DR-002, DR-004, DR-006 | S-004E | TASK-062..TASK-066 | App Experience Remodel: 3-Pane Page Builder, 12 OTT Widgets, WP Header/Menu Studio, Footer Builder & Bootstrap Live E2E | ☑ |
| OBJ-001..004 | CAP-003, CAP-006 | US-004, US-008, DR-002, DR-004, DR-006 | S-004F | TASK-067..TASK-072 | App Experience Pages Directory (search/filter/sort/view), New Page Creation Modal, Edit/Delete CRUD, `/experience/studio` & Compact Admin UI Scale | ☑ |
| OBJ-003 | CAP-006 | US-008, DR-002, DR-006 | S-008 | TASK-073..TASK-076 | Flutter bootstrap models, 12 native widget renderers, Mobile route/navigation integration, and Admin-published-to-Mobile verification | ☐ |
| OBJ-003 | CAP-006 | US-008, DR-002, DR-005, DR-006 | S-009 | TASK-077 | Desktop Flutter bootstrap (platform=desktop), header/navigation/window-control, 12 widget renderer, native page template and hover-zoom widget tests + native debug build | ☑ |
| OBJ-001, OBJ-003 | CAP-001, CAP-006 | US-001, US-008, DR-006, NFR-A11Y-001 | S-010 | TASK-078..TASK-087 | Crimson-Obsidian Studio design tokens, React UI kit, Dark/Light modes across 15 swatches, Admin `/` -> `/dashboard` redirect, Consumer Web UI & live E2E | ☑ |
| OBJ-003..005 | CAP-007..011 | US-005..008 | S-005..S-007 | Rolling wave (M3–M4) | Live/AVOD/Discovery/BI/Load/DR verification | ☐ |

