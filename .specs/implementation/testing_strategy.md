---
tier: 4
role: testing-strategy
depends-on: domain/user_stories.md · contracts/api_contracts.md · domain/domain_rules.md · architecture/security_model.md
feeds-into: execution/tasks.md
owner: AI-generated
updated: 2026-12-12
---

# Testing strategy

> AI instruction: Tests are written before implementation (`Tests first`) and traced to `US-NNN`, `DR-NNN`, and `NFR-*`. Never delete, skip, or weaken assertions to pass CI.

---

## Testing pyramid

| Layer | Type | Scope | What it verifies |
|---|---|---|---|
| Unit | Service & domain logic | Backend services, state machines, React/Flutter state logic | `DR-001`..`DR-006`, `WF-001`..`WF-003`, edge calculations |
| Integration | API + DB + Redis | All endpoints in `api_contracts.md` | HTTP status, RBAC (`401`/`403`), PostgreSQL constraints, webhook idempotency |
| Contract | OpenAPI parity | `packages/shared/api_contracts` vs. backend & clients | Zero request/response DTO drift |
| E2E | Vertical slice flows | `US-001`..`US-008` | Skeleton path, CMS publish, checkout reconciliation, authorized playback |
| Playback & Device Matrix | Media + DRM + UX | Declared support matrix (`M0-02`) | HLS/DASH ABR, captions, audio tracks, resume, concurrency, TV remote focus |
| Non-functional | Security, Load, A11y, DR | Staging & CI | `NFR-*` latency, log redaction, axe-core WCAG 2.2 AA, DB restore drill |

---

## Traceability & mocking rules

- Use real PostgreSQL and Redis test containers for repository/integration tests; never mock SQL behavior to verify migrations or unique constraints.
- Use explicit stub/sandbox adapters for external CDN/DRM, payment webhooks, and FFmpeg (for fast unit tests) plus real FFmpeg integration tests on small test fixtures kept outside Git or generated synthetically.
- Every `TASK-NNN` must list concrete `Tests first` covering both positive and negative cases before marking `state/completed/TASK-NNN.md`.
