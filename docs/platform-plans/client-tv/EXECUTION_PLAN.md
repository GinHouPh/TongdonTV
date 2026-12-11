# Smart TV and Streaming Device Apps — Execution Plan

**Platforms:** Samsung Tizen, LG webOS, Android TV/Google TV, Amazon Fire TV/Fire TV Stick, Apple tvOS/Apple TV, Roku and Chromecast with Google TV.  
**Source:** `docs/TONGDONTV_MASTER_PLAN.md`, OTT-01–03, OTT-06–19, OTT-20; especially OTT-09 playback and OTT-13 consumer applications.  
**Purpose:** Deliver a television-first consumer experience that shares TongdonTV APIs and business rules while respecting each TV OS, remote, store, playback and DRM environment.

## 1. Product boundaries and decisions

Treat these as distinct device targets even when they share a platform family. Android TV/Google TV and Fire OS may share portions of Android code but require separate device, certification and store validation. Chromecast with Google TV means a Google TV application target; a Google Cast sender/receiver feature is a separate scope decision. Apple TV targets tvOS, not the iOS app by default.

Before implementation, approve a per-platform support matrix: device models, OS versions, distribution/store, media formats, DRM, audio/video capabilities, accessibility, and release/update method. Validate the chosen framework for each target. The master plan does not prescribe a TV framework; do not assume Flutter mobile or web code can be reused for every TV OS.

## 2. Shared dependencies

- Stable backend/OpenAPI contracts for identity, profiles, catalog, home experience, search, subscription, entitlement, playback authorization, analytics and notifications.
- Admin-configurable TV layouts, artwork variants, content rows, availability and scheduling (OTT-06, 14).
- Streaming provider integration and an experimentally verified device × codec × DRM × resolution matrix (OTT-08/09).
- Shared design tokens, content models, telemetry/event semantics and localization rules (OTT-02/03/19).
- Test devices or representative certified devices, developer accounts and store submission access for each launch target.

## 3. Delivery stages

### A. Platform proof and app foundations

- [ ] Create a technical proof for Tizen, webOS, Android TV/Google TV, Fire TV, tvOS, Roku and Chromecast with Google TV before committing cross-platform reuse assumptions.
- [ ] Validate framework/runtime, player, DRM, API networking, device identity, telemetry, app size/performance and store policies for each platform.
- [ ] Record architecture decisions and a support matrix; mark unsupported combinations explicitly.
- [ ] Establish build, signing, packaging, versioning and release pipelines per vendor/device family.
- [ ] Define code sharing boundaries for API models, domain logic, design tokens and platform-specific UI/player implementations.

### B. TV navigation and experience system

- [ ] Implement remote-first focus model: directional movement, focus visibility, predictable initial focus, back behavior and focus restoration after dialogs/player exit.
- [ ] Design 10-foot layouts with legible typography, safe screen margins, overscan awareness, clear hierarchy and remote-reachable actions.
- [ ] Support keyboard/remote input, select/enter, back, play/pause and platform-specific media keys.
- [ ] Implement loading, empty, error, offline and expired-session states that remain operable using only a remote.
- [ ] Verify text scaling/contrast and accessibility semantics supported by each TV platform.

### C. Identity, home and discovery

- [ ] Add app launch/splash, onboarding or device activation flow appropriate to platform, sign-in, profile selection and session recovery.
- [ ] Support short-code/device activation only if approved; enforce server-side expiry, rate limits and account/device policies.
- [ ] Render CMS-managed banners, rails, continue watching and featured/live rows using TV artwork/layout variants.
- [ ] Implement browse, search, content detail, season/episode selection, availability messaging and watchlist using shared APIs.
- [ ] Handle regional restrictions, profile restrictions, stale content and feature flags consistently with other clients.

### D. Playback, live and media behavior

- [ ] Request backend playback authorization before playback and honor entitlement, territory, license window, device and concurrency decisions.
- [ ] Validate HLS/DASH and the approved DRM mode on actual target devices; capture startup time, rebuffering, errors and quality changes.
- [ ] Implement TV player controls for seek, resume, captions/subtitles, audio track, quality where supported, next episode, live/EPG behavior and exit confirmation as appropriate.
- [ ] Handle network loss, token expiry, suspend/resume, app termination and playback progress reporting.
- [ ] Verify codec, resolution, frame rate, HDR/audio formats and captions separately by model; do not advertise unsupported combinations.

### E. Subscription, monetization and engagement

- [ ] Display plan/access/purchase state from backend and provide platform-approved subscription/purchase journey where supported.
- [ ] Ensure purchase callbacks are server-verified before entitlement is granted; define customer account linking and restore behavior.
- [ ] Add PPV/rental, advertising or live reminders only for platforms/providers that pass technical and policy validation.
- [ ] Handle notification/deep-link capabilities and preferences only where platform support and product scope allow.

### F. Certification and release readiness

- [ ] Complete vendor-specific UI, privacy, content, payment, playback and metadata requirements.
- [ ] Test remote navigation, install/update/uninstall, login, profile switching, parental restrictions if supported, playback, DRM and network recovery on the support matrix.
- [ ] Validate low-memory behavior, app suspend/resume, slow/unstable network, backend outage and server-config fallback.
- [ ] Add privacy-safe analytics and crash/playback telemetry with platform, app version and device model dimensions.
- [ ] Use phased store rollout, version compatibility, rollback/disable plan and support escalation per vendor.

## 4. Platform coverage matrix

| Target | Main implementation boundary | Key validation |
|---|---|---|
| Samsung Tizen | Tizen app/runtime and media APIs | Model/OS fragmentation, DRM, player APIs, store certification |
| LG webOS | webOS app/runtime and media APIs | Model/OS fragmentation, DRM, player APIs, store certification |
| Android TV / Google TV | Android TV app and remote-first UI | Device/OEM coverage, Media3/DRM, Play certification |
| Amazon Fire TV / Stick | Fire OS app target | Fire OS/API compatibility, Amazon store and DRM |
| Apple TV | tvOS app target | Siri Remote/focus behavior, AVPlayer/DRM, App Store policy |
| Roku | Roku channel/runtime | BrightScript/SceneGraph capabilities, DRM, Roku certification |
| Chromecast with Google TV | Google TV app target | Android TV matrix; separately decide Cast sender/receiver support |

## 5. Acceptance criteria

- Every launched target has a named support matrix and release owner.
- A user can authenticate/link a device, select the correct profile, discover content and receive correct access status.
- Remote-only users can complete all critical navigation and playback actions with visible and predictable focus.
- Playback succeeds for all declared format/DRM/device combinations; unsupported combinations fail clearly and are not included in claims.
- Entitlement is decided server-side; subscription/purchase status is reconciled by the backend.
- App handles suspend/resume, playback progress, intermittent network and expired sessions without exposing secrets.
- Vendor certification, staged rollout, telemetry, rollback and customer support readiness are complete per target.

## 6. Explicit out-of-scope until decided

The master plan does not specify TV framework, TV store billing strategy, casting protocols, offline downloads, universal remote shortcuts, voice search, HDR/audio guarantees or exact model support. Each is a product/technical decision and should be added to the support matrix before implementation commitments.
