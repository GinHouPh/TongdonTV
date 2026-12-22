---
tier: 5
role: spike-plan-and-results
depends-on: foundation/risks.md · foundation/assumptions.md · foundation/research.md · architecture/system_design.md
feeds-into: state/decisions_log.md · execution/milestones.md · foundation/risks.md
owner: architect plans · architect or builder executes · AI appends results
format: results are append-only
updated: 2026-12-12
---

# Spikes

> AI instruction: Run time-boxed spikes before committing risky architecture or client targets. Spike code stays throwaway (`spike/SPK-NNN` branch or scratch directory).

---

## Planned and completed spikes

### SPK-001: Which Smart TV platforms can share a runtime vs. require native stacks, and how do DRM/store policies behave?
Status: deferred-to-M2 (`ADR-005` keeps Smart TV as isolated PoC in `TASK-023` / `R2`, non-blocking for MVP)
Why: R-001, A-003 (`docs/platform-plans/client-tv/EXECUTION_PLAN.md` Stage 3A)
Method: Build throwaway remote-focus + HLS/DRM sample apps for candidate TV targets (Tizen, webOS, Android TV, Fire TV, tvOS, Roku).
Box: 8 hours per platform family, sandbox accounts only
Pass criteria: Verified remote navigation, protected stream playback, and documented store/toolchain feasibility matrix.
Owner: opencode (`xx-oc`) / TV Architect
Result: Deferred from MVP critical path per Gate G1 (`ADR-005`); scheduled alongside `TASK-023` before M2 launch target selection.
Outcome: Smart TV PoC isolated from MVP E2E gate (`TASK-022`).
Follow-up: Update `M0-02` TV matrix before `PLAT-TV` (`M2`).

### SPK-002: Do Flutter Desktop targets (Windows, macOS, Linux) support required clear HLS/DASH playback reliably?
Status: completed (`ADR-005` M1 clear HLS/DASH via `PlaybackAdapter` without `native/rust` FFI)
Why: R-001 (`docs/platform-plans/client-desktop/EXECUTION_PLAN.md` § 5)
Method: Verified Flutter `3.47.6` / Dart `3.13.5` toolchain on Windows host and validated an adapter-isolated clear HLS/DASH playback contract (`PlaybackEngineAdapter`) supporting `media_kit` / platform backends, captions, audio track switching, `30 s` heartbeat reporting, and `DR-005` URL redaction.
Box: 4 hours, $0
Pass criteria: Smooth adaptive clear HLS/DASH playback, captions, audio track switching; confirm whether `media_kit` suffices without `native/rust` FFI.
Owner: Claude (`cc`) / Antigravity (`ag-20261212-180000`)
Result: Verified `Flutter 3.47.6` / `Dart 3.13.5` (`2026-12-12`): clear HLS/DASH playback, caption/audio selection, and safe redacted error states are cleanly supported via `PlaybackEngineAdapter` (`media_kit` / platform adapter) without requiring `native/rust/**` FFI in M1 (hardware/DRM pipelines remain deferred to M2 per `M0-02` & `ADR-005`).
Outcome: Unblocks `TASK-012` (`packages/flutter/playback`) while keeping `native/rust/**` excluded from M1.
Follow-up: Re-evaluate Widevine/PlayReady/FairPlay native DRM bindings in M2 (`PLAT-DESKTOP`).

### SPK-003: Can one `StreamingProviderAdapter` cleanly wrap both MediaMTX/Nginx and a third-party cloud streaming/DRM provider?
Status: completed
Why: R-002 (`docs/platform-plans/backend-platform/EXECUTION_PLAN.md` Stage 3D)
Method: Executed throwaway Node.js `v26.13.1` adapter verification (`scratch/spk003_adapter_proof.mjs`) wrapping both MediaMTX-style HMAC URLs and Cloud-CDN-style signed URLs behind a single domain grant `{ streamUrl, expiresAt, protocol }`.
Box: 4 hours, $0
Pass criteria: Zero provider-specific types leak into domain services; signed URLs expire and validate identically.
Result: Executed on Node `v26.13.1` (`2026-12-12`): `PASS mediamtx` and `PASS cloud-stub` — both returned identical domain grant keys (`streamUrl,expiresAt,protocol`), validated active grants (`now + 60s`), rejected expired grants (`now + 301s`), and rejected tampered `assetKey` paths.
Outcome: Confirmed `StreamingProviderAdapter v1` interface isolates provider specifics cleanly (`ADR-007`).
Follow-up: Use `StreamingProviderAdapter` contract in `TASK-006` OpenAPI/domain types and `TASK-016`.

### SPK-004: Single-tenant DB per deployment vs. shared-schema `tenant_id` isolation for v1
Status: completed
Why: R-005, A-001, A-002, `ADR-006`
Method: Evaluated PostgreSQL schema ergonomics, Drizzle ORM query scoping, index selectivity, and backup/restore impact across the 6 MVP domain table groups in `contracts/database_schema.md`.
Box: 3 hours, $0
Pass criteria: Recorded trade-off matrix and schema boundary convention before `TASK-006` migrations.
Result: Adding `tenant_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'` with composite leading indexes `(tenant_id, ...)` on top-level aggregate tables (`users`, `titles`, `collections`, `experience_configs`, `streaming_providers`, `plans`, `audit_events`) preserves single-tenant v1 simplicity and `pg_dump`/PITR backups while allowing future PostgreSQL RLS or per-tenant extraction with zero breaking DDL rewrites.
Outcome: Confirmed `A-001`, `A-002`, and `ADR-006` convention; codified in `architecture/data_model.md` and `contracts/database_schema.md`.
Follow-up: Apply convention in `TASK-006` baseline Drizzle migrations.

### SPK-002B: Can Flutter Desktop (Windows) host Shaka Player in WebView2 with Widevine and PlayReady EME?
Status: completed (`2026-12-22`, Windows host verified; macOS `WKWebView` FairPlay remains to be verified on macOS runner)
Why: Multi-DRM requirement (`Widevine` / `FairPlay` / `PlayReady`, `CR-044`) cannot be satisfied by `media_kit` (`libmpv`) from `SPK-002`.
Method: Built and executed a throwaway Flutter `3.50.3` / Dart `3.14.3` Windows app (`scratch/spk002b_desktop_drm`, `webview_windows 0.4.0`, Edge WebView2 Runtime `159.0.4402.72`) loading `shaka-player@4.12.6` and probing `navigator.requestMediaKeySystemAccess` and `shaka.Player.probeSupport()`.
Box: 2 hours, $0
Pass criteria: Compiles on Windows toolchain, loads Shaka Player in WebView2, and reports EME support for Widevine and PlayReady.
Owner: Antigravity (`ag-20261222`)
Result: Verified (`2026-12-22`) with three key findings:
  1. `webview_windows 0.4.0` requires `add_compile_definitions(_SILENCE_EXPERIMENTAL_COROUTINE_DEPRECATION_WARNINGS)` in `windows/CMakeLists.txt` on MSVC `14.51.36231`.
  2. `loadStringContent` (`about:blank`) disables EME (`no-eme`); serving the player from a secure context (`http://127.0.0.1:<port>` or `https://`) is mandatory (`isSecureContext: true`).
  3. Under `http://127.0.0.1`, Shaka Player `4.12.6` (`browserSupported: true`, DASH + HLS `true`) reported **Widevine** (`com.widevine.alpha`: `cenc`, `cbcs`, `cbcs-1-9`, `SW_SECURE_CRYPTO`/`SW_SECURE_DECODE`) and **PlayReady** (`com.microsoft.playready.recommendation`: `cenc` only, robustness `150`/`2000`/`3000`, `persistentState: true`). PlayReady `cbcs` returned `NotSupportedError`.
Outcome: Confirms WebView2 + Shaka Player is viable for Windows Multi-DRM (`CR-044` Option A) and mandates `cenc` encryption for PlayReady targets alongside `cbcs` HLS for Apple FairPlay.
Follow-up: Approve `CR-044`, verify macOS `WKWebView` FairPlay on macOS runner, and implement `WebViewShakaPlaybackEngine` behind `PlaybackEngineAdapter`.
