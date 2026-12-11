# Client Mobile App — Execution Plan

**Platforms:** Android and iOS phones/tablets. Android TV/Google TV and Amazon Fire TV are tracked separately in the [Smart TV and Streaming Device Apps plan](../client-tv/EXECUTION_PLAN.md).  
**Technology:** Flutter, Riverpod, Dio; shared Flutter design system/models/networking/playback packages.  
**Source:** `TONGDONTV_MASTER_PLAN.md`, OTT-01–04, OTT-08–19 and mobile compatibility requirements.

## 1. Outcomes and scope

Deliver a consistent, touch-first OTT experience on Android and iOS: secure account/profile access, content discovery, authorized on-demand/live playback, subscription and purchase journeys, personalization and reliable app updates. Backend APIs remain authoritative for identity, rights, payments and entitlements.

## 2. Dependencies

- Shared design tokens, Flutter components, navigation and accessibility patterns (OTT-02).
- OpenAPI contracts, typed models, Dio networking, error mapping and environment configuration (OTT-03).
- Identity/session/profile/device APIs, subscription/billing/entitlement APIs and provider-backed playback authorization (OTT-04, 08–12).
- Published content/catalog, artwork, home experience configuration, search/discovery, notifications and analytics APIs (OTT-06, 13–19).
- Confirmed playback/DRM provider matrix, supported OS versions, app store policies, payment rules and push notification setup.

## 3. Delivery stages

### A. App foundation and design system (OTT-01–03)
- Initialize Flutter app targets, flavors for development/staging/production, secure configuration, crash reporting and CI builds.
- Integrate shared Flutter design system, Riverpod conventions, routing, localization-ready text/layout and responsive phone/tablet behavior.
- Build API client with auth/session interceptors, cancellation/timeouts, typed errors, safe retries for idempotent requests and offline/network state.
- Establish accessibility semantics, text scaling, focus order, contrast and platform-consistent navigation.

### B. Identity, profiles and setup (OTT-04, 10)
- Registration, verification, login, logout, password recovery/reset and supported social sign-in.
- Secure token refresh/session expiry and account deletion/deactivation flows.
- Profile creation/switching, preferences, age/content restrictions where supported, device registration and device-limit handling.
- Explain permission requests contextually; avoid requesting notifications or device access before needed.

### C. Browse and content discovery (OTT-13, 14, 17)
- Configurable home page: banners, rails, featured/upcoming content and continue watching.
- Search with results, filters/suggestions as supported; browse by category, genre, collection and content type.
- Detail pages for movie/show/episode/live content: metadata, artwork, availability, trailers, related content and clear access/purchase state.
- Watchlist, ratings/reviews and moderation/reporting behavior where enabled.
- Handle empty catalog, regional unavailability, stale content and backend feature flags gracefully.

### D. Playback and media controls (OTT-07–09, 15)
- Request playback authorization before opening a stream; enforce entitlement, geo, device, schedule and rights decisions from backend.
- Integrate approved native/provider playback per OS and format (HLS/DASH as available); implement loading/error/retry and network interruption recovery.
- Player controls: play/pause, seek, resume, quality where supported, audio/subtitle selection, captions, orientation/fullscreen, next episode and live behavior.
- Persist playback progress and handle app background/foreground, audio focus, interruptions, picture-in-picture/casting only where selected and supported.
- DRM, secure URL/token lifecycle and concurrency/device limits follow provider and platform requirements; never persist raw playback secrets.

### E. Account, subscription and commerce (OTT-11–12, 16)
- Plans, trial/renewal status, subscription management and purchase/restore paths appropriate to each store and the chosen business model.
- TVOD/PPV/rental details and purchase flow only where enabled; show price, availability and access duration clearly.
- Surface payment failures, renewal/grace states, cancellation and support route without assuming local payment success.
- Backend confirms transactions and updates entitlement; reconcile app-store purchase receipts using the approved server flow.

### F. Live, notifications and engagement (OTT-15, 17–19)
- Live guide/schedules, event detail, reminders and live playback/late-join behavior.
- Push notification registration with consent, deep links and destination authorization; respect notification preferences.
- Capture privacy-conscious analytics for onboarding, discovery, playback quality and commerce; avoid personal/payment data.
- Advertising/ad markers and measurement integrated only through approved monetization provider and policy.

### G. Release hardening (OTT-20)
- OS/device compatibility, playback/DRM matrix, accessibility, localization, network degradation, security and store compliance checks.
- App signing, staged rollout, release notes, feature flags, crash/ANR monitoring and rollback/kill-switch procedures.

## 4. Acceptance criteria

- User can register/sign in, verify as required, manage profiles/devices, recover sessions and sign out safely.
- User can browse/search/detail content and receives clear availability/access outcomes.
- Authorized playback works on every declared supported device/provider combination, resumes correctly and reports recoverable failures.
- Subscription or PPV state is verified by backend before access is granted; restore/cancel/failure states are understandable.
- Deep links and push notification routes resolve to authorized content without leaking content to the wrong profile.
- App supports accessibility text scaling and screen reader navigation for authentication, browse, detail, player and purchase-critical flows.
- Crash/error and playback quality telemetry is available by release/platform without logging secrets or sensitive payloads.

## 5. Open decisions

Confirm Android/iOS minimum versions and devices, store billing versus external billing rules, DRM vendors, casting/PiP requirements (and coordinate Cast sender/receiver scope with [Smart TV and Streaming Device Apps](../client-tv/EXECUTION_PLAN.md)), download/offline rights (not specified in the source plan; confirm before implementing `native/rust/download_manager`), ad SDK/provider, supported languages and initial release scope. Treat offline downloads as a separate capability requiring explicit DRM, rights, storage and renewal design.
