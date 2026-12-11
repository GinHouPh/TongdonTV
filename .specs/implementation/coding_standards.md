---
tier: 4
role: coding-standards
depends-on: foundation/brief.md · architecture/system_design.md
feeds-into: all code generation
owner: human-owned
scope: global — applies to all generated and human-written code
updated: 2026-12-12
---

# Coding standards

> AI instruction: Follow the language conventions below across `applications/`, `packages/`, and `native/rust/`.

---

## Languages & Runtimes (pinned at `SET-02` after Gate G2)

| Stack | Language / Tooling | Standards |
|---|---|---|
| Backend & Web/Admin | TypeScript (strict mode) on Node.js LTS | `"strict": true`, `"noUncheckedIndexedAccess": true`, ESLint + Prettier |
| Mobile & Desktop | Dart / Flutter (stable channel) | `flutter_lints` / `dart format`, `dart analyze` zero warnings |
| Native Services | Rust (stable toolchain) | `cargo fmt --check`, `cargo clippy -- -D warnings` |

---

## Naming conventions

| Thing | Convention | Example |
|---|---|---|
| TS/JS files | kebab-case | `playback-auth.service.ts` |
| React components | PascalCase | `TitleRailCard.tsx` |
| Dart files / classes | snake_case files / PascalCase classes | `playback_controller.dart` / `PlaybackController` |
| Functions / variables | camelCase | `authorizePlayback()` |
| Constants | SCREAMING_SNAKE | `MAX_CONCURRENT_STREAMS` |
| DB tables & columns | snake_case | `media_assets`, `created_at` |
| API routes | kebab-case | `/api/v1/playback/authorize` |
| Env vars | SCREAMING_SNAKE | `DATABASE_URL`, `REDIS_URL` |

---

## Cross-cutting hygiene

- Never log secrets, bearer/refresh tokens, payment payloads, or signed playback URLs (`DR-005`).
- Validate all external inputs at controller/boundary layers with explicit schemas.
- Never import or copy code/scripts/assets from `design-evidence/` (`DR-006`).
