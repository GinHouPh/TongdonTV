import type { AdminIconName } from "@/components/admin-icons";

export type ModuleMaturity = "live" | "partial" | "planned";

export interface Level3NavItem {
  id: string;
  label: string;
  href: string;
  description: string;
}

export interface Level2NavItem {
  id: string;
  label: string;
  href: string;
  status: ModuleMaturity;
  requiredRoles?: readonly string[];
  level3: readonly Level3NavItem[];
}

export interface Level1DockModule {
  id: string;
  label: string;
  shortLabel: string;
  icon: AdminIconName;
  status: ModuleMaturity;
  capabilityRef: string;
  summary: string;
  defaultHref: string;
  requiredRoles?: readonly string[];
  level2: readonly Level2NavItem[];
}

export const ADMIN_NAVIGATION_TREE: readonly Level1DockModule[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    shortLabel: "Dashboard",
    icon: "dashboard",
    status: "live",
    capabilityRef: "CAP-001 · CAP-011",
    summary: "Operational service readiness, business metrics, and streaming analytics across 7d/30d/90d windows.",
    defaultHref: "/dashboard",
    level2: [
      {
        id: "dash-overview",
        label: "Dashboard",
        href: "/dashboard",
        status: "live",
        level3: [
          {
            id: "dash-overview-health",
            label: "Service Health & Readiness",
            href: "/dashboard?section=health",
            description: "PostgreSQL & Redis probe telemetry (/health/ready)",
          },
          {
            id: "dash-overview-summary",
            label: "Operational KPI Summary",
            href: "/dashboard?section=summary",
            description: "Titles, active subscriptions, media queue, and audit counts",
          },
          {
            id: "dash-overview-shortcuts",
            label: "Module Quick-Launch",
            href: "/dashboard?section=modules",
            description: "Role-gated entry points across Admin operations",
          },
        ],
      },
      {
        id: "dash-business",
        label: "Revenue & Churn",
        href: "/dashboard?section=business",
        status: "live",
        requiredRoles: ["super_admin", "finance_operator", "support_operator"],
        level3: [
          {
            id: "dash-biz-range",
            label: "Date-Range Selector",
            href: "/dashboard?section=business&range=30d",
            description: "Bookmarkable 7d / 30d / 90d revenue & churn window",
          },
          {
            id: "dash-biz-kpis",
            label: "Revenue & Subscription KPIs",
            href: "/dashboard?section=business",
            description: "Gross revenue, refunds, active/trial/canceled plans",
          },
          {
            id: "dash-biz-csv",
            label: "Revenue Breakdown & CSV",
            href: "/dashboard?section=business",
            description: "Subscriptions by plan and audited CSV export",
          },
        ],
      },
      {
        id: "dash-streaming",
        label: "Playback Telemetry",
        href: "/dashboard?section=streaming",
        status: "live",
        requiredRoles: ["super_admin", "content_editor", "reviewer_publisher"],
        level3: [
          {
            id: "dash-str-sessions",
            label: "Concurrent & Completed Plays",
            href: "/dashboard?section=streaming",
            description: "Live active sessions, completed watches, average position",
          },
          {
            id: "dash-str-platforms",
            label: "Sessions by Platform",
            href: "/dashboard?section=streaming",
            description: "Traffic split across web, mobile, desktop, and TV",
          },
          {
            id: "dash-str-titles",
            label: "Top Streamed Titles",
            href: "/dashboard?section=streaming",
            description: "Most-watched catalog items in the selected window",
          },
        ],
      },
    ],
  },
  {
    id: "content",
    label: "Content Studio",
    shortLabel: "Content",
    icon: "content",
    status: "live",
    capabilityRef: "CAP-003 · WF-001",
    summary: "Catalog hierarchy (movies, series, seasons, episodes, shorts, audio), collections, multi-kind assets, and WF-001 publishing.",
    defaultHref: "/content",
    requiredRoles: ["super_admin", "content_editor", "reviewer_publisher"],
    level2: [
      {
        id: "cnt-movies",
        label: "Movies",
        href: "/content",
        status: "live",
        level3: [
          {
            id: "cnt-mov-create",
            label: "Create Movie Draft",
            href: "/content?section=create",
            description: "Create movie drafts with metadata, genres & cast/crew",
          },
          {
            id: "cnt-mov-workflow",
            label: "Publishing Workflow (WF-001)",
            href: "/content?section=workflow",
            description: "Blocker checklist, preview playback & approve/publish gates",
          },
        ],
      },
      {
        id: "cnt-tv",
        label: "TV Shows",
        href: "/content/tv",
        status: "live",
        level3: [
          {
            id: "cnt-tv-hierarchy",
            label: "Series, Seasons & Episodes",
            href: "/content/tv?section=create",
            description: "Create series/season/episode hierarchy and per-episode metadata",
          },
          {
            id: "cnt-tv-workflow",
            label: "Publishing Workflow (WF-001)",
            href: "/content/tv?section=workflow",
            description: "Blocker checklist, preview playback & approve/publish gates",
          },
        ],
      },
      {
        id: "cnt-live",
        label: "Live TV",
        href: "/content/live",
        status: "live",
        level3: [
          {
            id: "cnt-live-channels",
            label: "Channels & Streams",
            href: "/content/live?section=create",
            description: "Create live channel titles and manage stream metadata",
          },
        ],
      },
      {
        id: "cnt-videos",
        label: "Videos",
        href: "/content/videos",
        status: "live",
        level3: [
          {
            id: "cnt-vid-create",
            label: "Trailers & Audio",
            href: "/content/videos?section=create",
            description: "Create trailer and audio titles",
          },
        ],
      },
      {
        id: "cnt-shorts",
        label: "Shorts",
        href: "/content/shorts",
        status: "live",
        level3: [
          {
            id: "cnt-short-create",
            label: "Create Short",
            href: "/content/shorts?section=create",
            description: "Create vertical short-form titles",
          },
        ],
      },
      {
        id: "cnt-import-tmdb",
        label: "Import from TMDb",
        href: "/content/import/tmdb",
        status: "live",
        level3: [
          {
            id: "cnt-imp-tmdb-title",
            label: "Search by Title",
            href: "/content/import/tmdb",
            description: "Search TMDb by title, review matches, and import as drafts",
          },
          {
            id: "cnt-imp-tmdb-id",
            label: "Import by TMDb ID",
            href: "/content/import/tmdb",
            description: "Paste one numeric TMDb id and import it as a draft",
          },
          {
            id: "cnt-imp-tmdb-movies-tv",
            label: "Movies / TV Shows",
            href: "/content/import/tmdb",
            description: "Search TMDb restricted to movies or TV shows",
          },
          {
            id: "cnt-imp-tmdb-bulk",
            label: "Bulk Import by ID",
            href: "/content/import/tmdb",
            description: "Paste many TMDb ids (or upload a CSV of ids) and import in bulk",
          },
        ],
      },
      {
        id: "cnt-import-omdb",
        label: "Import from OMDb",
        href: "/content/import/omdb",
        status: "live",
        level3: [
          {
            id: "cnt-imp-omdb-title",
            label: "Search by Title",
            href: "/content/import/omdb",
            description: "Search OMDb by title and import matches as drafts",
          },
          {
            id: "cnt-imp-omdb-id",
            label: "Import by IMDb ID",
            href: "/content/import/omdb",
            description: "Paste one IMDb id (tt…) and import it as a draft",
          },
          {
            id: "cnt-imp-omdb-movies-tv",
            label: "Movies / TV Shows",
            href: "/content/import/omdb",
            description: "Search OMDb restricted to movies or TV shows",
          },
          {
            id: "cnt-imp-omdb-bulk",
            label: "Bulk Import by IMDb ID",
            href: "/content/import/omdb",
            description: "Paste many IMDb ids (or upload a CSV of ids) and import in bulk",
          },
        ],
      },
      {
        id: "cnt-import-csv",
        label: "Import from CSV",
        href: "/content/import/csv",
        status: "live",
        level3: [
          {
            id: "cnt-imp-csv-upload",
            label: "Upload or Paste CSV",
            href: "/content/import/csv",
            description: "Upload a CSV catalog and create draft titles in bulk",
          },
        ],
      },
      {
        id: "cnt-collections",
        label: "Categories & Collections",
        href: "/content?section=collections",
        status: "live",
        level3: [
          {
            id: "cnt-col-crud",
            label: "Collections CRUD",
            href: "/content?section=collections",
            description: "Create, update, and organize curated catalog collections",
          },
          {
            id: "cnt-col-order",
            label: "Title Assignment & Order",
            href: "/content?section=collections",
            description: "Attach catalog titles and manage display sorting",
          },
        ],
      },
      {
        id: "cnt-assets",
        label: "Media Assets Manager",
        href: "/content?section=assets",
        status: "live",
        level3: [
          {
            id: "cnt-ast-upload",
            label: "Presigned Multi-Kind Upload",
            href: "/content?section=assets",
            description: "Upload video_source, artwork, subtitles, audio_track, trailer",
          },
          {
            id: "cnt-ast-status",
            label: "Asset Processing Drawer",
            href: "/content?section=assets",
            description: "Inspect asset versions, duration, and storage keys per title",
          },
        ],
      },
    ],
  },
  {
    id: "experience",
    label: "App Experience",
    shortLabel: "Experience",
    icon: "experience",
    status: "live",
    capabilityRef: "CAP-006 · ADR-010",
    summary: "Typed Server-Driven UI (SDUI) homepage & page builder across Web, Desktop, Mobile, and 10-foot TV.",
    defaultHref: "/experience",
    requiredRoles: ["super_admin", "content_editor"],
    level2: [
      {
        id: "exp-builder",
        label: "Page Builder",
        href: "/experience",
        status: "live",
        level3: [
          {
            id: "exp-bld-pages",
            label: "Pages",
            href: "/experience",
            description: "Search, filter, Grid/List browse, create new pages & manage layouts",
          },
          {
            id: "exp-bld-rails",
            label: "3-Pane Widget Studio",
            href: "/experience/studio",
            description: "Drag or insert 12 OTT widgets, reorder stacks & edit properties per page",
          },
          {
            id: "exp-bld-preview",
            label: "Multi-Device & 10-Foot TV Preview",
            href: "/experience/studio?section=preview",
            description: "Live preview frame including 5% overscan TV focus cards",
          },
          {
            id: "exp-bld-history",
            label: "Version History & Rollback",
            href: "/experience/studio?section=history",
            description: "Inspect published snapshots and restore prior layouts in one click",
          },
        ],
      },
      {
        id: "exp-nav",
        label: "Header & Menus",
        href: "/experience/pages",
        status: "live",
        level3: [
          {
            id: "exp-nav-pages",
            label: "Created Pages & WordPress Tree",
            href: "/experience/pages?section=pages",
            description: "Organize Mix, Movies, TV Shows, Videos & Live TV sub-menus",
          },
          {
            id: "exp-nav-menus",
            label: "Logo, Style & Action Area",
            href: "/experience/pages?section=menus",
            description: "Configure square/rectangle logo, Search, Library, Playlist & Account buttons",
          },
        ],
      },
      {
        id: "exp-themes",
        label: "Footer & Appearance",
        href: "/experience/appearance",
        status: "live",
        level3: [
          {
            id: "exp-thm-presets",
            label: "Footer Columns & Brand Copy",
            href: "/experience/appearance?section=themes",
            description: "Manage variable Company copy, Quick Links columns & theme tokens",
          },
          {
            id: "exp-thm-popups",
            label: "Popups & Announcements",
            href: "/experience/appearance?section=popups",
            description: "Scheduled maintenance banners & campaign modals",
          },
        ],
      },
    ],
  },
  {
    id: "infra",
    label: "Streaming Infra",
    shortLabel: "Infra",
    icon: "infra",
    status: "partial",
    capabilityRef: "CAP-003 · CAP-004",
    summary: "FFmpeg transcode job queue, streaming edge/DRM providers, masked secrets, and infrastructure readiness.",
    defaultHref: "/jobs",
    requiredRoles: ["super_admin", "content_editor", "reviewer_publisher"],
    level2: [
      {
        id: "inf-jobs",
        label: "Media Queue",
        href: "/jobs",
        status: "live",
        level3: [
          {
            id: "inf-job-list",
            label: "Status-Filtered Job Queue",
            href: "/jobs?section=queue",
            description: "Monitor queued, processing, failed & completed FFmpeg jobs",
          },
          {
            id: "inf-job-retry",
            label: "Error Logs & Safe Retry",
            href: "/jobs?section=retry",
            description: "Inspect failure stderr summaries and trigger audited retries",
          },
        ],
      },
      {
        id: "inf-providers",
        label: "Providers & Secrets",
        href: "/settings/providers",
        status: "live",
        requiredRoles: ["super_admin"],
        level3: [
          {
            id: "inf-prv-cards",
            label: "Provider Adapter Registry",
            href: "/settings/providers?section=registry",
            description: "Inspect MediaMTX / Origin health, priority & active status",
          },
          {
            id: "inf-prv-rotate",
            label: "Secret Rotation (DR-005)",
            href: "/settings/providers?section=rotate",
            description: "Update encrypted provider credentials cleanly with •••• masking",
          },
        ],
      },
      {
        id: "inf-health",
        label: "Infra Monitoring",
        href: "/roadmap?module=infra&section=monitoring",
        status: "planned",
        level3: [
          {
            id: "inf-hlt-transcode",
            label: "ABR Profiles & Storage",
            href: "/roadmap?module=infra&section=monitoring",
            description: "FFmpeg HLS/DASH ladders & S3/RustFS bucket policies",
          },
          {
            id: "inf-hlt-drm",
            label: "CDN & DRM Config",
            href: "/roadmap?module=infra&section=drm",
            description: "Widevine, FairPlay, PlayReady license adapter settings",
          },
        ],
      },
    ],
  },
  {
    id: "customers",
    label: "Customers",
    shortLabel: "Customers",
    icon: "customers",
    status: "partial",
    capabilityRef: "CAP-002 · OTT-10",
    summary: "Subscriber search, household profiles, registered devices, active playback sessions, and support notes.",
    defaultHref: "/finance",
    requiredRoles: ["super_admin", "support_operator", "finance_operator"],
    level2: [
      {
        id: "cus-lookup",
        label: "Customer Directory",
        href: "/finance?section=lookup",
        status: "live",
        level3: [
          {
            id: "cus-dir-search",
            label: "Email Search & Account Inspect",
            href: "/finance?section=lookup",
            description: "Search viewer accounts and inspect status & role context",
          },
          {
            id: "cus-dir-profiles",
            label: "Profiles & Maturity Locks",
            href: "/finance?section=profiles",
            description: "View household profiles (adult/kids) & preferred locale",
          },
          {
            id: "cus-dir-devices",
            label: "Registered Devices",
            href: "/finance?section=devices",
            description: "Inspect registered web, mobile, desktop, and TV devices",
          },
        ],
      },
      {
        id: "cus-support",
        label: "Sessions & Support",
        href: "/roadmap?module=customers&section=support",
        status: "planned",
        level3: [
          {
            id: "cus-sup-sessions",
            label: "Active Auth & Stream Sessions",
            href: "/roadmap?module=customers&section=support",
            description: "Revoke active refresh families & playback slots",
          },
          {
            id: "cus-sup-tickets",
            label: "Support Tickets & Feedback",
            href: "/roadmap?module=customers&section=feedback",
            description: "Operator notes and customer feedback triage queue",
          },
        ],
      },
    ],
  },
  {
    id: "subscriptions",
    label: "Subscriptions",
    shortLabel: "Plans",
    icon: "subscriptions",
    status: "partial",
    capabilityRef: "CAP-005 · OTT-11",
    summary: "Subscription lifecycle visibility, entitlements ledger, plans pricing tiers, trials, and promo coupons.",
    defaultHref: "/finance?section=subscriptions",
    requiredRoles: ["super_admin", "finance_operator", "support_operator"],
    level2: [
      {
        id: "sub-active",
        label: "Active Subscriptions",
        href: "/finance?section=subscriptions",
        status: "live",
        level3: [
          {
            id: "sub-act-status",
            label: "Customer Plans & Renewals",
            href: "/finance?section=subscriptions",
            description: "Inspect subscription billing periods & provider IDs",
          },
          {
            id: "sub-act-entitlements",
            label: "Authoritative Entitlements",
            href: "/finance?section=entitlements",
            description: "Verify DR-003 webhook-backed scope & validity dates",
          },
        ],
      },
      {
        id: "sub-plans",
        label: "Plans & Coupons",
        href: "/roadmap?module=subscriptions&section=plans",
        status: "planned",
        level3: [
          {
            id: "sub-pln-crud",
            label: "Plans Pricing & Device Caps",
            href: "/roadmap?module=subscriptions&section=plans",
            description: "Configure SVOD pricing intervals & stream limits",
          },
          {
            id: "sub-pln-coupons",
            label: "Trials, Memberships & Coupons",
            href: "/roadmap?module=subscriptions&section=coupons",
            description: "Manage free trial durations and promotional codes",
          },
        ],
      },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    shortLabel: "Finance",
    icon: "finance",
    status: "live",
    capabilityRef: "CAP-005 · DR-003 · DR-004",
    summary: "Payment transaction ledgers, webhook reconciliation, audited refund execution, and invoice statements.",
    defaultHref: "/finance",
    requiredRoles: ["super_admin", "finance_operator", "support_operator"],
    level2: [
      {
        id: "fin-hub",
        label: "Finance & Support",
        href: "/finance",
        status: "live",
        level3: [
          {
            id: "fin-hub-summary",
            label: "Global Commerce Summary",
            href: "/finance?section=summary",
            description: "Live MRR, active subscriptions, and payment volume snapshot",
          },
          {
            id: "fin-hub-tx",
            label: "Transactions & Payments",
            href: "/finance?section=transactions",
            description: "Inspect customer payment transactions & provider event IDs",
          },
          {
            id: "fin-hub-refund",
            label: "Audited Refunds (DR-004)",
            href: "/finance?section=refunds",
            description: "Mandatory reason capture with ledger/entitlement impact preview",
          },
        ],
      },
      {
        id: "fin-invoices",
        label: "Invoices, Tax & Reconciliation",
        href: "/roadmap?module=finance&section=invoices",
        status: "planned",
        level3: [
          {
            id: "fin-inv-list",
            label: "Invoices & Tax/GST Rules",
            href: "/roadmap?module=finance&section=invoices",
            description: "Immutable invoice statements & regional tax configuration",
          },
          {
            id: "fin-inv-recon",
            label: "Gateway Reconciliation",
            href: "/roadmap?module=finance&section=reconciliation",
            description: "Daily webhook settlement & payout variance reports",
          },
        ],
      },
    ],
  },
  {
    id: "rights",
    label: "Rights & Compliance",
    shortLabel: "Rights",
    icon: "rights",
    status: "partial",
    capabilityRef: "CAP-011 · DR-001",
    summary: "Per-title country geo-restrictions, time availability windows, licensing contracts, and copyright holds.",
    defaultHref: "/content?section=territories",
    requiredRoles: ["super_admin", "content_editor", "reviewer_publisher"],
    level2: [
      {
        id: "rgt-geo",
        label: "Territory & Geo Rights",
        href: "/content?section=territories",
        status: "live",
        level3: [
          {
            id: "rgt-geo-rules",
            label: "Country Allow/Deny Matrix",
            href: "/content?section=territories",
            description: "Configure ISO-2 territory rules & access_type per title",
          },
          {
            id: "rgt-geo-windows",
            label: "Availability Time Windows",
            href: "/content?section=territories",
            description: "Manage validFrom / validUntil enforcement (DR-001)",
          },
        ],
      },
      {
        id: "rgt-licensing",
        label: "Licensing & Takedowns",
        href: "/roadmap?module=rights&section=licensing",
        status: "planned",
        level3: [
          {
            id: "rgt-lic-contracts",
            label: "Licensor Contracts & Alerts",
            href: "/roadmap?module=rights&section=licensing",
            description: "Track studio window expirations before scheduled unpublish",
          },
          {
            id: "rgt-lic-dmca",
            label: "Copyright & Compliance Holds",
            href: "/roadmap?module=rights&section=compliance",
            description: "Audited takedown workflow & regulatory evidence export",
          },
        ],
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    shortLabel: "Admin",
    icon: "admin",
    status: "live",
    capabilityRef: "CAP-002 · Module 14",
    summary: "Operator provisioning, MFA resets, RBAC permission matrix, tenant security policies, and immutable audit logs.",
    defaultHref: "/settings/admins",
    requiredRoles: ["super_admin"],
    level2: [
      {
        id: "adm-users",
        label: "Admin Users",
        href: "/settings/admins",
        status: "live",
        level3: [
          {
            id: "adm-usr-directory",
            label: "Operator Directory",
            href: "/settings/admins?section=directory",
            description: "Active & disabled operator accounts with role badges",
          },
          {
            id: "adm-usr-invite",
            label: "Invite & MFA Secret",
            href: "/settings/admins?section=invite",
            description: "Provision new operators with one-time TOTP onboarding key",
          },
          {
            id: "adm-usr-lifecycle",
            label: "Suspend, Reset MFA & Roles",
            href: "/settings/admins?section=directory",
            description: "Self-lockout protected operator controls & role updates",
          },
        ],
      },
      {
        id: "adm-rbac",
        label: "RBAC & Roles",
        href: "/settings/rbac",
        status: "live",
        level3: [
          {
            id: "adm-rbc-matrix",
            label: "Role Permission Matrix",
            href: "/settings/rbac?section=matrix",
            description: "Inspect least-privilege permissions per operator role",
          },
          {
            id: "adm-rbc-edit",
            label: "Edit Role Permissions",
            href: "/settings/rbac?section=editor",
            description: "Update permission scopes safely with audit logging",
          },
        ],
      },
      {
        id: "adm-security",
        label: "Security Policies",
        href: "/settings/security",
        status: "live",
        level3: [
          {
            id: "adm-sec-mfa",
            label: "MFA & Idle Session Timeout",
            href: "/settings/security?section=policies",
            description: "Enforce admin MFA and idle expiration windows",
          },
          {
            id: "adm-sec-lockout",
            label: "Lockout & CIDR IP Allowlist",
            href: "/settings/security?section=allowlist",
            description: "Configure brute-force thresholds and trusted CIDR ranges",
          },
        ],
      },
      {
        id: "adm-audit",
        label: "Audit Logs",
        href: "/audit",
        status: "live",
        level3: [
          {
            id: "adm-aud-filters",
            label: "Action & Outcome Filters",
            href: "/audit?section=filters",
            description: "Bookmarkable audit search across all privileged mutations",
          },
          {
            id: "adm-aud-ledger",
            label: "Immutable Event Stream",
            href: "/audit?section=ledger",
            description: "Append-only correlation IDs and redacted DR-004 metadata",
          },
        ],
      },
    ],
  },
  {
    id: "live",
    label: "Live Streaming",
    shortLabel: "Live TV",
    icon: "live",
    status: "planned",
    capabilityRef: "CAP-008 · OTT-15",
    summary: "Linear broadcast channels, live events, EPG schedule grids, ingest monitoring, and catch-up DVR recordings.",
    defaultHref: "/roadmap?module=live",
    level2: [
      {
        id: "liv-dashboard",
        label: "Live Dashboard",
        href: "/roadmap?module=live&section=overview",
        status: "planned",
        level3: [
          {
            id: "liv-dsh-ingest",
            label: "Active Channels & Ingest Health",
            href: "/roadmap?module=live&section=overview",
            description: "Real-time RTMP/SRT ingest status and bitrate monitoring",
          },
          {
            id: "liv-dsh-failover",
            label: "Stream Failover Controls",
            href: "/roadmap?module=live&section=failover",
            description: "Primary/backup origin switchover controls",
          },
        ],
      },
      {
        id: "liv-epg",
        label: "Channels, Events & EPG",
        href: "/roadmap?module=live&section=channels",
        status: "planned",
        level3: [
          {
            id: "liv-epg-grid",
            label: "Channel Registry & Schedules",
            href: "/roadmap?module=live&section=channels",
            description: "EPG time slots and live event key provisioning",
          },
          {
            id: "liv-epg-dvr",
            label: "Recordings & Catch-Up TV",
            href: "/roadmap?module=live&section=dvr",
            description: "Time-shift buffers & live-to-VOD archive windows",
          },
        ],
      },
    ],
  },
  {
    id: "monetization",
    label: "Monetization",
    shortLabel: "Monetize",
    icon: "monetization",
    status: "planned",
    capabilityRef: "CAP-009 · OTT-16",
    summary: "AVOD/HVOD ad pods, PPV/TVOD rental windows, advertising campaigns, and licensor revenue-sharing ledgers.",
    defaultHref: "/roadmap?module=monetization",
    level2: [
      {
        id: "mon-models",
        label: "Models & PPV Rentals",
        href: "/roadmap?module=monetization&section=models",
        status: "planned",
        level3: [
          {
            id: "mon-mdl-tiers",
            label: "SVOD / AVOD / HVOD Rules",
            href: "/roadmap?module=monetization&section=models",
            description: "Hybrid monetization entitlements and watch windows",
          },
          {
            id: "mon-mdl-ppv",
            label: "TVOD & Event PPV Pricing",
            href: "/roadmap?module=monetization&section=ppv",
            description: "Per-title purchase & 48-hour rental pricing rules",
          },
        ],
      },
      {
        id: "mon-ads",
        label: "Advertisements & Revenue Share",
        href: "/roadmap?module=monetization&section=ads",
        status: "planned",
        level3: [
          {
            id: "mon-ads-vast",
            label: "Ad Pods & VAST Tags",
            href: "/roadmap?module=monetization&section=ads",
            description: "Pre-roll/mid-roll cue points & advertiser pacing",
          },
          {
            id: "mon-ads-revshare",
            label: "Partner Revenue Splits",
            href: "/roadmap?module=monetization&section=revshare",
            description: "Licensor royalty ledgers and periodic payout exports",
          },
        ],
      },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    shortLabel: "Marketing",
    icon: "marketing",
    status: "planned",
    capabilityRef: "CAP-010 · OTT-18",
    summary: "Promotional campaigns, referrals, affiliates, and consent-checked push, email & SMS messaging.",
    defaultHref: "/roadmap?module=marketing",
    level2: [
      {
        id: "mkt-campaigns",
        label: "Promotions & Referrals",
        href: "/roadmap?module=marketing&section=campaigns",
        status: "planned",
        level3: [
          {
            id: "mkt-cmp-promos",
            label: "Campaign Windows",
            href: "/roadmap?module=marketing&section=campaigns",
            description: "Scheduled launch promos and deep-link attribution",
          },
          {
            id: "mkt-cmp-ref",
            label: "Referrals & Affiliates",
            href: "/roadmap?module=marketing&section=referrals",
            description: "Partner tracking links & reward rules",
          },
        ],
      },
      {
        id: "mkt-comms",
        label: "Notifications, Email & SMS",
        href: "/roadmap?module=marketing&section=notifications",
        status: "planned",
        level3: [
          {
            id: "mkt-cms-templates",
            label: "Templates & Audience Preview",
            href: "/roadmap?module=marketing&section=notifications",
            description: "Segmented messaging with consent & opt-out enforcement",
          },
          {
            id: "mkt-cms-delivery",
            label: "Delivery Logs",
            href: "/roadmap?module=marketing&section=delivery",
            description: "SMTP/Push/SMS queue status and bounce handling",
          },
        ],
      },
    ],
  },
  {
    id: "discovery",
    label: "Discovery",
    shortLabel: "Discovery",
    icon: "discovery",
    status: "planned",
    capabilityRef: "CAP-010 · OTT-17",
    summary: "Catalog search tuning, recommendation weights, trending overrides, watchlists, and review moderation.",
    defaultHref: "/roadmap?module=discovery",
    level2: [
      {
        id: "dsc-search",
        label: "Search & Recommendations",
        href: "/roadmap?module=discovery&section=search",
        status: "planned",
        level3: [
          {
            id: "dsc-sch-synonyms",
            label: "Index & Synonym Rules",
            href: "/roadmap?module=discovery&section=search",
            description: "Catalog search ranking boosts & typo tolerance",
          },
          {
            id: "dsc-sch-trending",
            label: "Recommendations & Trending",
            href: "/roadmap?module=discovery&section=trending",
            description: "Algorithmic similarity weights & editorial pins",
          },
        ],
      },
      {
        id: "dsc-moderation",
        label: "Watchlists & Moderation",
        href: "/roadmap?module=discovery&section=moderation",
        status: "planned",
        level3: [
          {
            id: "dsc-mod-reviews",
            label: "Reviews & Ratings Queue",
            href: "/roadmap?module=discovery&section=moderation",
            description: "Content safety & community review moderation actions",
          },
        ],
      },
    ],
  },
  {
    id: "reports",
    label: "Reports & BI",
    shortLabel: "Reports",
    icon: "reports",
    status: "planned",
    capabilityRef: "CAP-011 · OTT-19",
    summary: "Cohort retention, content completion funnels, streaming QoE telemetry, and custom scheduled BI exports.",
    defaultHref: "/roadmap?module=reports",
    level2: [
      {
        id: "rep-standard",
        label: "Business, Content & User BI",
        href: "/roadmap?module=reports&section=standard",
        status: "planned",
        level3: [
          {
            id: "rep-std-cohorts",
            label: "Retention & LTV Cohorts",
            href: "/roadmap?module=reports&section=standard",
            description: "Subscription tenure & conversion funnel analysis",
          },
          {
            id: "rep-std-qoe",
            label: "Streaming QoE & Completion",
            href: "/roadmap?module=reports&section=qoe",
            description: "Startup latency, rebuffer ratio & episode completion",
          },
        ],
      },
      {
        id: "rep-custom",
        label: "Custom Reports",
        href: "/roadmap?module=reports&section=custom",
        status: "planned",
        level3: [
          {
            id: "rep-cst-builder",
            label: "Saved Dimension Queries",
            href: "/roadmap?module=reports&section=custom",
            description: "Custom date-range metrics & role-gated exports",
          },
        ],
      },
    ],
  },
  {
    id: "settings",
    label: "System Settings",
    shortLabel: "System",
    icon: "settings",
    status: "planned",
    capabilityRef: "CAP-001 · OTT-20",
    summary: "Platform configuration, feature flags, API keys, webhooks, automation workflows, and backup/restore triggers.",
    defaultHref: "/roadmap?module=settings",
    requiredRoles: ["super_admin"],
    level2: [
      {
        id: "sys-general",
        label: "General & Feature Flags",
        href: "/roadmap?module=settings&section=general",
        status: "planned",
        level3: [
          {
            id: "sys-gen-flags",
            label: "Runtime Feature Flags",
            href: "/roadmap?module=settings&section=general",
            description: "Progressive rollout toggles and platform metadata",
          },
          {
            id: "sys-gen-api",
            label: "API Keys & Webhooks",
            href: "/roadmap?module=settings&section=webhooks",
            description: "Service clients, webhook logs & retry policies",
          },
        ],
      },
      {
        id: "sys-ops",
        label: "Workflows & Backups",
        href: "/roadmap?module=settings&section=backups",
        status: "planned",
        level3: [
          {
            id: "sys-ops-logs",
            label: "Automation & System Logs",
            href: "/roadmap?module=settings&section=backups",
            description: "Cron/worker run history and redacted diagnostics",
          },
          {
            id: "sys-ops-backup",
            label: "Backup & Restore Drills",
            href: "/roadmap?module=settings&section=dr",
            description: "PostgreSQL snapshot verification & RPO/RTO checks",
          },
        ],
      },
    ],
  },
];

export function hasRoleAccess(
  userRoles: readonly string[],
  requiredRoles?: readonly string[],
): boolean {
  if (!requiredRoles || requiredRoles.length === 0) return true;
  if (userRoles.includes("super_admin")) return true;
  return userRoles.some((role) => requiredRoles.includes(role));
}

export function resolveDockModuleByRoute(
  pathname: string,
  queryModule?: string | null,
): Level1DockModule {
  if (pathname.startsWith("/roadmap") && queryModule) {
    const byQuery = ADMIN_NAVIGATION_TREE.find((m) => m.id === queryModule);
    if (byQuery) return byQuery;
  }
  if (pathname.startsWith("/content")) {
    return ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
  }
  if (pathname.startsWith("/experience")) {
    return ADMIN_NAVIGATION_TREE.find((m) => m.id === "experience")!;
  }
  if (pathname.startsWith("/jobs") || pathname.startsWith("/settings/providers")) {
    return ADMIN_NAVIGATION_TREE.find((m) => m.id === "infra")!;
  }
  if (pathname.startsWith("/finance")) {
    return ADMIN_NAVIGATION_TREE.find((m) => m.id === "finance")!;
  }
  if (
    pathname.startsWith("/settings/admins") ||
    pathname.startsWith("/settings/security") ||
    pathname.startsWith("/settings/rbac") ||
    pathname.startsWith("/audit")
  ) {
    return ADMIN_NAVIGATION_TREE.find((m) => m.id === "administration")!;
  }
  return ADMIN_NAVIGATION_TREE[0]!;
}

export function resolveActiveLevel2(
  dockModule: Level1DockModule,
  pathname: string,
  querySection?: string | null,
): Level2NavItem {
  if (querySection) {
    const bySection = dockModule.level2.find((item) =>
      item.href.includes(`section=${querySection}`),
    );
    if (bySection) return bySection;
  }
  // Longest-prefix match so nested routes (e.g. /content/tv, /content/import,
  // /content/[id]) resolve to their library entry, not the Movies root.
  const byPath = dockModule.level2
    .filter((item) => {
      const baseHref = item.href.split("?")[0]!;
      return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
    })
    .sort(
      (a, b) =>
        b.href.split("?")[0]!.length - a.href.split("?")[0]!.length,
    )[0];
  return byPath ?? dockModule.level2[0]!;
}
