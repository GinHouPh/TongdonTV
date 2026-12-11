# Client Web App — Execution Plan

**Technology:** React/Next.js, Zustand, TanStack Query; shared React design system, API client and models.  
**Scope note:** The consumer browser app is separate from TV OS apps; Chromecast with Google TV refers to the TV app target in the [Smart TV and Streaming Device Apps plan](../client-tv/EXECUTION_PLAN.md).  
**Source:** `TONGDONTV_MASTER_PLAN.md`, OTT-01–04, OTT-08–19, web compatibility and deployment plans.  
**Scope:** Consumer-facing web experience; administration UI is covered separately.

## 1. Outcomes and scope

Deliver a responsive, discoverable and accessible consumer OTT site across supported desktop/tablet/mobile browsers. Users can authenticate, browse, discover, purchase/manage access and play content where browser/provider/DRM support is confirmed.

## 2. Dependencies

- React/Next.js app foundation, shared React tokens/components, SSR/metadata strategy and CI/CD (OTT-01/02).
- OpenAPI contracts, typed API client, TanStack Query conventions, auth/session and error models (OTT-03/04).
- Catalog/CMS, experience configuration, subscriptions/billing/entitlements, playback authorization, search and analytics APIs (OTT-06–19).
- Confirmed supported browser/OS matrix, streaming provider, HLS/DASH and DRM combinations, payment approach, cookie/privacy policy and CDN configuration.

## 3. Delivery stages

### A. Web foundation and experience system
- Initialize Next.js routes, environments, configuration and deployment pipeline.
- Integrate design tokens, responsive components, Zustand for UI state and TanStack Query for server data/cache invalidation.
- Define rendering/cache policy: public catalog/SEO metadata may be cached only within rights/freshness rules; personalized and account data remain private and correctly vary by session.
- Add accessible semantic layouts, keyboard navigation, focus management, reduced motion, loading/empty/error states and localization-ready components.

### B. Identity and account
- Registration, verification, login/logout, password recovery/reset, supported social login and session refresh.
- Secure cookie/token handling, CSRF protections appropriate to chosen auth architecture, session expiry and account deletion/deactivation.
- Profile management, preferences and device/session views where supported.

### C. Browse, search and SEO
- CMS-controlled homepage, banners, rails and featured/upcoming sections.
- Browse by category/genre/type; search and filters/suggestions as provided by API.
- Content details with metadata, artwork, trailers, related titles, availability and clear plan/purchase actions.
- Use canonical URLs, structured metadata and crawl rules intentionally; never index private or geographically restricted states.
- Implement watchlist, continue watching, ratings/reviews and moderation/reporting when enabled.

### D. Browser playback
- Obtain backend playback authorization and validate rights/entitlement before starting streams.
- Integrate selected browser player for supported HLS/DASH and DRM combinations; use capability detection and graceful unsupported-device messaging.
- Implement responsive player controls, seek/resume, captions/subtitles, audio selection, quality where available, fullscreen and live behavior.
- Recover from network interruption, token expiry and provider failures; avoid caching protected media URLs or secrets in public storage.
- Validate autoplay, browser policy, tab visibility, audio focus and adaptive bitrate behavior across declared browser matrix.

### E. Plans, payments and monetization
- Plan comparison, trial/subscription status, purchase and account management with clear renewal/cancellation terms.
- TVOD/PPV/rental purchase flow where enabled, including currency/tax display supplied by backend.
- Payment provider redirect/return and webhook-confirmed state; never treat client callback alone as proof of payment or entitlement.
- Ad-supported experience only with selected provider, consent/privacy rules and measurement contract.

### F. Live, engagement and operations
- Live schedules/event pages and authorized event playback.
- Deep links, web notifications where selected, email preferences and campaign landing pages.
- Privacy-conscious analytics for discovery, conversion and playback quality with consent controls as required by product policy.
- Feature flags, runtime configuration and error monitoring; maintain safe fallback when remote configuration is unavailable.

### G. Production hardening
- Browser compatibility, accessibility, responsive, SEO, security, performance, privacy and playback validation.
- CDN/cache headers, TLS, CSP/security headers, error budgets, monitoring, rollback and staged deployment.
- Verify hydration, route transitions, session isolation, stale cache behavior and cross-tab sign-out.

## 4. Acceptance criteria

- Supported browser matrix is explicit; critical pages render and function across it at agreed viewport sizes.
- Authentication/session behavior is secure and private data never leaks between users or cached responses.
- User can discover content and receive correct rights/access outcomes from backend.
- Playback works for every declared browser/DRM/provider combination and unsupported cases are clearly handled.
- Purchase completion is backend-confirmed before access is shown; failed/abandoned flows recover cleanly.
- Core flows meet agreed accessibility checks, SEO metadata rules and performance budgets.
- Deployment has monitoring, rollback and no exposure of secrets or protected playback tokens in logs/URLs beyond provider requirements.

## 5. Open decisions

Confirm browser/OS support, playback library/provider and DRM matrix, public catalog SEO scope, SSR/cache freshness policy, payment and tax handling, consent requirements, ad stack, languages, target performance budgets and whether installable PWA behavior is required. The master plan specifies React/Next.js but leaves these product and provider decisions open. Treat `design-evidence/` strictly as non-executable visual/layout reference snapshots—never reuse its third-party HTML, scripts, or brand assets; implement UI using clean-room tokens and components in `packages/shared/design_tokens` and `packages/react/design_system`.
