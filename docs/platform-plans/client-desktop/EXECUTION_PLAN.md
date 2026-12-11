# Client Desktop Apps — Execution Plan

**Platforms:** Windows, macOS and Linux desktop. Apple TV, Roku and other television targets are tracked separately in the [Smart TV and Streaming Device Apps plan](../client-tv/EXECUTION_PLAN.md).  
**Technology:** Flutter; shared Flutter design system/models/networking/playback packages. Native Rust services are an optional integration for justified platform capabilities.  
**Source:** `TONGDONTV_MASTER_PLAN.md`, OTT-01–04, OTT-08–19 and platform compatibility plan.

## 1. Outcomes and scope

Provide an OTT client optimized for large screens, keyboard/mouse and remote-like navigation where appropriate. Preserve shared discovery, identity, entitlement and playback behavior while adapting windowing, input, update and media handling to each desktop OS.

## 2. Dependencies

- Flutter desktop targets and packaging/signing pipelines for Windows/macOS/Linux.
- Shared Flutter UI, Riverpod/Dio, API models and playback abstraction (OTT-02/03).
- Central identity/profile/device, content/discovery, billing/entitlement and playback authorization services (OTT-04, 06, 08–12, 17).
- Explicit support matrix for OS versions, codecs, HLS/DASH, DRM, hardware decoding, screen sizes and distribution channels.

## 3. Delivery stages

### A. Platform foundation
- Initialize per-OS build flavors, app identifiers, secure configuration, logging, crash reporting and CI packaging.
- Define shared route/state architecture and OS-specific adapters; document native dependency and Rust FFI boundaries if needed.
- Support resizable windows, minimum dimensions, scaling, dark/light themes and clean app lifecycle handling.

### B. Input and navigation experience
- Build desktop shell with predictable sidebar/top navigation, focus management and deep links.
- Support keyboard navigation, shortcuts for common player/navigation actions, mouse hover/focus feedback and accessible labels.
- Adapt content grids, artwork and details for wide layouts; avoid mobile-only interaction assumptions.
- Handle multiple windows/screens and display scaling to the degree selected in supported matrix.

### C. Identity and catalog
- Implement registration/login/recovery, secure sessions, profile switching, device registration/limits and account actions.
- Implement configurable home, browse/search, content details, watchlist and continue watching using common API contracts.
- Surface content rights, subscription/PPV access and region/device restrictions from server decisions.

### D. Playback
- Integrate playback provider/native media stack per OS, validating HLS/DASH, subtitles, audio tracks, seeking, resume, live and adaptive quality.
- Implement playback authorization, signed URL/token lifecycle, DRM where available, hardware decoding and concurrency handling.
- Recover from stream/network/device errors with actionable feedback; preserve progress through app close/restart where supported.
- Test media stack and codec differences separately for Windows, macOS and Linux; record unsupported combinations in product support matrix.

### E. Commerce and platform capabilities
- Implement subscription and PPV display/purchase/restore flows using approved payment strategy and backend verification.
- Add notifications/deep links where supported by OS and chosen notification provider.
- Add ad-supported playback only after provider and measurement integration are selected.
- Consider system integration (media keys, notifications, launch behavior) only when consistent across target OSs and supported by product scope.

### F. Packaging and production readiness
- Produce signed/notarized artifacts and release channels appropriate to chosen distribution (store/direct package/repository).
- Establish update strategy, staged rollout, rollback, release notes and compatibility policy.
- Verify installation, upgrade, uninstall, clean data, proxy/network behavior, security and crash telemetry on real OS versions.

## 4. Acceptance criteria

- Build/install/update/uninstall paths work for each declared OS and distribution channel.
- Keyboard-only users can reach all major areas and operate playback; focus is visible and predictable.
- Window resizing/scaling and multi-monitor use do not hide controls or corrupt layout.
- Playback and DRM behavior are validated per OS/device/provider tuple; published support matrix matches actual coverage.
- Identity, entitlements, device limits and purchase state are verified by backend.
- App state and playback progress recover appropriately after interruption, network loss and restart.
- Each OS release has signing, versioning, crash monitoring and a documented rollback path.

## 5. Open decisions and risks

Desktop DRM and protected playback vary significantly by OS, provider and packaging path; prove the chosen provider early. Confirm Linux distributions, minimum OS versions, distribution method, auto-update expectations, remote-control support, offline playback (and whether `native/rust/download_manager` or `system_integration` are required), casting and hardware decoding priorities. These are not specified in the master plan and affect schedule and support commitments.
