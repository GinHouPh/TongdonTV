---
tier: 4
role: backend-implementation-guide
depends-on: architecture/system_design.md · contracts/api_contracts.md · contracts/database_schema.md · architecture/security_model.md · domain/domain_rules.md
feeds-into: execution/tasks.md · implementation/testing_strategy.md
owner: AI-generated · human-approved
updated: 2026-12-12
---

# Backend guide

> AI instruction: Generate all Node.js API, service, and worker code under `applications/backend/` to match the modular monolith boundaries in `architecture/module_map.md`. Contracts in `api_contracts.md` and `database_schema.md` take precedence.

---

## Folder structure (`applications/backend/`)

```text
applications/backend/
├── api/src/
│   ├── core/               # config validation, DB/Redis pools, logger redaction, errors, health
│   └── modules/
│       └── [module]/       # identity, content, media, playback, commerce, live, engagement, analytics
│           ├── [module].router.ts
│           ├── [module].controller.ts
│           ├── [module].service.ts      # enforces DR-* invariants & state machines
│           ├── [module].repository.ts   # SQL/ORM queries only
│           ├── [module].schema.ts       # DTO validation schemas
│           └── [module].test.ts
├── services/               # shared domain services & provider adapters (streaming, DRM, payments, mail)
└── workers/                # FFmpeg media packaging, scheduled publish/expiry, webhooks, notifications
```

---

## Layer rules & adapter pattern

- **Routers/Controllers:** Parse/validate DTOs, attach `correlationId`, enforce RBAC middleware (`security_model.md`), delegate to service, serialize standard response/error envelope.
- **Services:** Enforce `DR-001`..`DR-006`, execute ACID transactions, call external streaming/payment/DRM systems **only** through adapter interfaces in `services/`.
- **Repositories:** Encapsulate PostgreSQL access; never contain authorization or billing business logic.
- **Workers:** Idempotent job handlers with bounded retries and dead-letter queues; FFmpeg runs as an isolated subprocess on scratch storage, uploading outputs to Object Storage.
