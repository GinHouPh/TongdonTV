---
tier: 0
role: canonical-vocabulary
owner: human + AI (append-only)
scope: all files must use these exact terms — no synonyms
updated: 2026-12-12
---

# Glossary

> AI instruction: Read this before writing any spec or code. Every term used across all
> files must match the definitions here exactly. If a new domain term appears during
> generation, add it here before continuing. Never use synonyms for defined terms.

---

## How to add a term

1. Place it alphabetically
2. Write a single precise definition (one sentence)
3. Note if it maps to a specific data entity, API resource, or UI concept
4. Add the date it was introduced

---

## Terms

### Asset
**Definition:** A physical media file (video source, encoded HLS/DASH package, audio track, subtitle/caption file, or artwork image) stored in object storage and linked to a Title or Episode.
**Maps to:** `MediaAsset` entity / `/assets` API resource
**Added:** 2026-12-12

### Entitlement
**Definition:** An authoritative backend record granting a User access to a Title, Channel, or Plan window under specific subscription, TVOD/PPV, territory, and concurrency rules.
**Maps to:** `Entitlement` entity / `/entitlements` & playback authorization engine
**Added:** 2026-12-12

### Live Channel / Live Event
**Definition:** A real-time linear stream (`Channel`) or scheduled broadcast (`Event`) ingested via the streaming provider and authorized per viewer entitlement and territory.
**Maps to:** `LiveChannel`, `LiveEvent` entities / `/live` API resource
**Added:** 2026-12-12

### Playback Authorization
**Definition:** The server-side decision process that verifies authentication, Profile restrictions, Entitlement, territory rights, Device registration, and concurrent-stream limits before issuing a short-lived playback token or DRM license.
**Maps to:** `PlaybackSession` / `POST /playback/authorize`
**Added:** 2026-12-12

### Profile
**Definition:** A viewer sub-identity under a User account holding personalized watchlist, continue-watching progress, language preferences, and maturity restrictions.
**Maps to:** `Profile` entity / `/profiles` API resource
**Added:** 2026-12-12

### Subscription
**Definition:** A recurring membership agreement linking a User to a Plan, lifecycle status (`trialing`, `active`, `past_due`, `grace`, `canceled`, `expired`), and verified billing provider state.
**Maps to:** `Subscription` entity / `/subscriptions` API resource
**Added:** 2026-12-12

### Title
**Definition:** A catalog content item (movie, series, season, episode, short, or audio/trailer item) carrying metadata, taxonomy, rights windows, and editorial publication status.
**Maps to:** `Title` entity / `/catalog/titles` API resource
**Added:** 2026-12-12

### User
**Definition:** An authenticated account holder (consumer or admin operator) identified by credentials, roles, and registered Devices.
**Maps to:** `User` entity / `/auth`, `/users` API resources
**Added:** 2026-12-12

---

## Forbidden synonyms

> These pairs are common sources of drift. Use only the left-hand term everywhere.

| Use this | Never use |
|---|---|
| `Title` | `Movie/ContentObject/Item` (when referring to the generic catalog record) |
| `Asset` | `MediaFile/Attachment/Blob` |
| `Entitlement` | `Permission/AccessFlag` (for commercial content access) |
| `Playback Authorization` | `Stream Unlock / Video Token Check` |
| `Profile` | `Sub-account / Persona` (in data/API contracts) |
| `Admin Console` | `Backoffice / Staff Portal` |
