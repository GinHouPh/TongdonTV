# TongdonTV

Open-source, API-driven multi-platform OTT (Over-The-Top) streaming platform architecture and execution planning repository.

> **Current Status:** Planning and specification stage — no application source code or runtime dependencies have been scaffolded yet. Implementation tracks begin only after resolving the Milestone 0 scope and provider decisions (`Gate G1`–`G3` in [`.specs/state/current_state.md`](.specs/state/current_state.md)).

## Repository Map

- [`AGENTS.md`](AGENTS.md) — Universal AI coding agent & contributor entry point (`system2specs` workflow, Golden Rules, worktree & claim protocol).
- [`.specs/_index.md`](.specs/_index.md) — `system2specs` Tier 0–5 specification workspace (`Profile: Deep`), regeneration rules, and helper script ([`specs.sh`](.specs/tools/specs.sh)):
  - [`state/current_state.md`](.specs/state/current_state.md) — Current phase (`planning`), active stage, and open gates (`G1`–`G3`).
  - [`execution/tasks.md`](.specs/execution/tasks.md) & [`execution/milestones.md`](.specs/execution/milestones.md) — Vertical slices and executable `TASK-NNN` contracts.
- [`docs/`](docs/TONGDONTV_MASTER_PLAN.md) — Reference master plan and platform execution checklists (kept outside `.specs/`):
  - [`TONGDONTV_MASTER_PLAN.md`](docs/TONGDONTV_MASTER_PLAN.md) — 20-phase master implementation plan (`OTT-01` to `OTT-20`), target monorepo layout, centralized business engines, and platform architecture.
  - [`platform-plans/README.md`](docs/platform-plans/README.md) — Cross-platform delivery order, shared release gates, and workstream plans:
    - [`tasks.md`](docs/platform-plans/tasks.md) — High-level `M0`–`M7` / `OTT-01`–`20` roadmap index.
    - [`project-setup/EXECUTION_PLAN.md`](docs/platform-plans/project-setup/EXECUTION_PLAN.md) — Monorepo, local services, CI/CD, and observability foundation.
    - [`backend-platform/EXECUTION_PLAN.md`](docs/platform-plans/backend-platform/EXECUTION_PLAN.md) — Centralized Node.js API, PostgreSQL/Redis, FFmpeg workers, streaming/DRM, and commerce engines.
    - [`admin-panel/EXECUTION_PLAN.md`](docs/platform-plans/admin-panel/EXECUTION_PLAN.md) — React/Next.js administration console.
    - [`client-web/EXECUTION_PLAN.md`](docs/platform-plans/client-web/EXECUTION_PLAN.md) — Consumer React/Next.js web app.
    - [`client-mobile/EXECUTION_PLAN.md`](docs/platform-plans/client-mobile/EXECUTION_PLAN.md) — Consumer Flutter Android and iOS apps.
    - [`client-desktop/EXECUTION_PLAN.md`](docs/platform-plans/client-desktop/EXECUTION_PLAN.md) — Consumer Flutter Windows, macOS, and Linux apps.
    - [`client-tv/EXECUTION_PLAN.md`](docs/platform-plans/client-tv/EXECUTION_PLAN.md) — Smart TV and streaming device targets (Tizen, webOS, Android TV/Google TV, Fire TV, tvOS, Roku, Chromecast with Google TV).
- `design-evidence/` — Static third-party visual/layout reference snapshots kept solely as non-executable inspiration; third-party HTML, scripts, and brand assets must never be copied into implementation packages.

## License

MIT — see [`LICENSE`](LICENSE).
