---
tier: 3
role: user-flows
depends-on: domain/user_stories.md · contracts/ui_contracts.md
feeds-into: implementation/frontend_guide.md · implementation/testing_strategy.md
owner: AI-generated in P4 · human-reviewed
updated: 2026-12-12
---

# User flows

## UF-001: Viewer Onboarding, Subscription & Authorized Playback (`US-002`, `US-006`, `US-007`, `US-008`)
1. Viewer lands on Home (`/`) and browses public CMS rails or searches `/search`.
2. Viewer selects a Title (`/title/:slug`) and sees availability (`Included with Plan` / `Rent` / `Region Unavailable`).
3. If unauthenticated, Viewer signs in or registers (`/auth/login`), registers Device, and selects a Profile (`/profiles`).
4. If unentitled, Viewer completes checkout (`/plans` → `/checkout`); client polls/refreshes entitlement until webhook-confirmed (`DR-003`).
5. Viewer enters `/watch/:titleId`; client calls `POST /api/v1/playback/authorize`, receives signed stream URL, plays adaptive HLS/DASH, and sends periodic heartbeats.

## UF-002: Content Editor Ingest, Processing & Publish (`US-004`, `US-005`)
1. Editor authenticates into Admin Console with MFA (`US-003`).
2. Editor creates `Title` (`draft`) and uploads primary video, artwork, and subtitles via presigned storage URL.
3. FFmpeg worker packages HLS/DASH variants and transitions Asset to `ready`, moving Title to `review`.
4. Reviewer verifies metadata/artwork/playback preview and publishes (`published` or `scheduled`), invalidating public catalog cache.

## UF-003: Support & Finance Refund Audit (`US-003`, `US-007`)
1. Finance Operator signs in with MFA and searches customer in `/customers`.
2. Operator inspects Subscription, PaymentTransactions, and active Entitlements.
3. Operator submits refund with mandatory reason; backend executes provider refund, updates ledger/entitlements atomically, and writes an immutable `AuditEvent` (`DR-004`).
