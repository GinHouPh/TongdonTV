import type { AdminIconName } from "@/components/admin-icons";

export type ModuleMaturity = "live" | "partial" | "planned";

export interface Level3NavItem {
  id: string;
  label: string;
  href: string;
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
          },
          {
            id: "dash-overview-summary",
            label: "Operational KPI Summary",
            href: "/dashboard?section=summary",
          },
          {
            id: "dash-overview-shortcuts",
            label: "Module Quick-Launch",
            href: "/dashboard?section=modules",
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
          },
          {
            id: "dash-biz-kpis",
            label: "Revenue & Subscription KPIs",
            href: "/dashboard?section=business",
          },
          {
            id: "dash-biz-csv",
            label: "Revenue Breakdown & CSV",
            href: "/dashboard?section=business",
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
          },
          {
            id: "dash-str-platforms",
            label: "Sessions by Platform",
            href: "/dashboard?section=streaming",
          },
          {
            id: "dash-str-titles",
            label: "Top Streamed Titles",
            href: "/dashboard?section=streaming",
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
            id: "cnt-mov-list",
            label: "Movies",
            href: "/content",
          },
          {
            id: "cnt-mov-create",
            label: "Create Movie Draft",
            href: "/content/new?library=movies",
          },
          {
            id: "cnt-mov-collections",
            label: "Collections",
            href: "/content/collections?from=movies",
          },
          {
            id: "cnt-mov-genres",
            label: "Genres",
            href: "/content/genres?from=movies",
          },
          {
            id: "cnt-mov-tags",
            label: "Tags",
            href: "/content/tags?from=movies",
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
            id: "cnt-tv-list",
            label: "TV Shows",
            href: "/content/tv",
          },
          {
            id: "cnt-tv-hierarchy",
            label: "Create Series, Seasons & Episodes",
            href: "/content/new?library=tv",
          },
          {
            id: "cnt-tv-collections",
            label: "Collections",
            href: "/content/collections?from=tv",
          },
          {
            id: "cnt-tv-genres",
            label: "Genres",
            href: "/content/genres?from=tv",
          },
          {
            id: "cnt-tv-tags",
            label: "Tags",
            href: "/content/tags?from=tv",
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
            id: "cnt-live-list",
            label: "Live TV",
            href: "/content/live",
          },
          {
            id: "cnt-live-channels",
            label: "Create Channel & Stream",
            href: "/content/new?library=live",
          },
          {
            id: "cnt-live-collections",
            label: "Collections",
            href: "/content/collections?from=live",
          },
          {
            id: "cnt-live-genres",
            label: "Genres",
            href: "/content/genres?from=live",
          },
          {
            id: "cnt-live-tags",
            label: "Tags",
            href: "/content/tags?from=live",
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
            id: "cnt-vid-list",
            label: "Videos",
            href: "/content/videos",
          },
          {
            id: "cnt-vid-create",
            label: "Create Trailer & Audio",
            href: "/content/new?library=videos",
          },
          {
            id: "cnt-vid-collections",
            label: "Collections",
            href: "/content/collections?from=videos",
          },
          {
            id: "cnt-vid-genres",
            label: "Genres",
            href: "/content/genres?from=videos",
          },
          {
            id: "cnt-vid-tags",
            label: "Tags",
            href: "/content/tags?from=videos",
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
            id: "cnt-short-list",
            label: "Shorts",
            href: "/content/shorts",
          },
          {
            id: "cnt-short-create",
            label: "Create Short",
            href: "/content/new?library=shorts",
          },
          {
            id: "cnt-short-collections",
            label: "Collections",
            href: "/content/collections?from=shorts",
          },
          {
            id: "cnt-short-genres",
            label: "Genres",
            href: "/content/genres?from=shorts",
          },
          {
            id: "cnt-short-tags",
            label: "Tags",
            href: "/content/tags?from=shorts",
          },
        ],
      },
      {
        id: "cnt-import",
        label: "Import",
        href: "/content/import-wizard",
        status: "live",
        level3: [
          {
            id: "cnt-imp-movies",
            label: "Import Movies",
            href: "/content/import-wizard?library=movies",
          },
          {
            id: "cnt-imp-tv",
            label: "Import TV Shows",
            href: "/content/import-wizard?library=tv",
          },
          {
            id: "cnt-imp-live",
            label: "Import Live TV",
            href: "/content/import-wizard?library=live",
          },
          {
            id: "cnt-imp-videos",
            label: "Import Videos",
            href: "/content/import-wizard?library=videos",
          },
          {
            id: "cnt-imp-shorts",
            label: "Import Shorts",
            href: "/content/import-wizard?library=shorts",
          },
        ],
      },
      {
        id: "cnt-person",
        label: "Person",
        href: "/content/persons",
        status: "live",
        level3: [
          {
            id: "cnt-person-list",
            label: "Person",
            href: "/content/persons",
          },
          {
            id: "cnt-person-categories",
            label: "Category",
            href: "/content/categories",
          },
          {
            id: "cnt-person-tags",
            label: "Tag",
            href: "/content/tags?from=persons",
          },
          {
            id: "cnt-person-collections",
            label: "Collections",
            href: "/content/collections?from=persons",
          },
        ],
      },
      // CR-036/CR-037: Categories management stays under Person; Collections,
      // Genres & Tags are managed from each library menu above (shared sets,
      // scoped by ?from=<libraryId>) and assigned per item on the shared
      // /content/[id] editor (assign-only pickers, copied from Person).
      {
        id: "cnt-assets",
        label: "Media Assets Manager",
        href: "/content/assets",
        status: "live",
        level3: [
          {
            id: "cnt-ast-upload",
            label: "Presigned Multi-Kind Upload",
            href: "/content/assets",
          },
          {
            id: "cnt-ast-status",
            label: "Asset Processing Drawer",
            href: "/content/assets",
          },
        ],
      },
      {
        id: "cnt-publishing",
        label: "Publishing Workflow",
        href: "/content/publishing",
        status: "live",
        requiredRoles: ["content_editor", "reviewer_publisher", "super_admin"],
        level3: [
          {
            id: "cnt-pub-review",
            label: "Review Queue",
            href: "/content/publishing",
          },
          {
            id: "cnt-pub-approve",
            label: "Approve & Schedule",
            href: "/content/publishing",
          },
          {
            id: "cnt-pub-live",
            label: "Published Catalog",
            href: "/content/publishing",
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
          },
          {
            id: "exp-bld-rails",
            label: "3-Pane Widget Studio",
            href: "/experience/studio",
          },
          {
            id: "exp-bld-preview",
            label: "Multi-Device & 10-Foot TV Preview",
            href: "/experience/studio?section=preview",
          },
          {
            id: "exp-bld-history",
            label: "Version History & Rollback",
            href: "/experience/studio?section=history",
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
          },
          {
            id: "exp-nav-menus",
            label: "Logo, Style & Action Area",
            href: "/experience/pages?section=menus",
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
          },
          {
            id: "exp-thm-popups",
            label: "Popups & Announcements",
            href: "/experience/appearance?section=popups",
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
          },
          {
            id: "inf-job-retry",
            label: "Error Logs & Safe Retry",
            href: "/jobs?section=retry",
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
          },
          {
            id: "inf-prv-rotate",
            label: "Secret Rotation (DR-005)",
            href: "/settings/providers?section=rotate",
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
          },
          {
            id: "inf-hlt-drm",
            label: "CDN & DRM Config",
            href: "/roadmap?module=infra&section=drm",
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
          },
          {
            id: "cus-dir-profiles",
            label: "Profiles & Maturity Locks",
            href: "/finance?section=profiles",
          },
          {
            id: "cus-dir-devices",
            label: "Registered Devices",
            href: "/finance?section=devices",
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
          },
          {
            id: "cus-sup-tickets",
            label: "Support Tickets & Feedback",
            href: "/roadmap?module=customers&section=feedback",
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
          },
          {
            id: "sub-act-entitlements",
            label: "Authoritative Entitlements",
            href: "/finance?section=entitlements",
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
          },
          {
            id: "sub-pln-coupons",
            label: "Trials, Memberships & Coupons",
            href: "/roadmap?module=subscriptions&section=coupons",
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
          },
          {
            id: "fin-hub-tx",
            label: "Transactions & Payments",
            href: "/finance?section=transactions",
          },
          {
            id: "fin-hub-refund",
            label: "Audited Refunds (DR-004)",
            href: "/finance?section=refunds",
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
          },
          {
            id: "fin-inv-recon",
            label: "Gateway Reconciliation",
            href: "/roadmap?module=finance&section=reconciliation",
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
          },
          {
            id: "rgt-geo-windows",
            label: "Availability Time Windows",
            href: "/content?section=territories",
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
          },
          {
            id: "rgt-lic-dmca",
            label: "Copyright & Compliance Holds",
            href: "/roadmap?module=rights&section=compliance",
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
          },
          {
            id: "adm-usr-invite",
            label: "Invite & MFA Secret",
            href: "/settings/admins?section=invite",
          },
          {
            id: "adm-usr-lifecycle",
            label: "Suspend, Reset MFA & Roles",
            href: "/settings/admins?section=directory",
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
          },
          {
            id: "adm-rbc-edit",
            label: "Edit Role Permissions",
            href: "/settings/rbac?section=editor",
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
          },
          {
            id: "adm-sec-lockout",
            label: "Lockout & CIDR IP Allowlist",
            href: "/settings/security?section=allowlist",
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
          },
          {
            id: "adm-aud-ledger",
            label: "Immutable Event Stream",
            href: "/audit?section=ledger",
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
          },
          {
            id: "liv-dsh-failover",
            label: "Stream Failover Controls",
            href: "/roadmap?module=live&section=failover",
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
          },
          {
            id: "liv-epg-dvr",
            label: "Recordings & Catch-Up TV",
            href: "/roadmap?module=live&section=dvr",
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
          },
          {
            id: "mon-mdl-ppv",
            label: "TVOD & Event PPV Pricing",
            href: "/roadmap?module=monetization&section=ppv",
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
          },
          {
            id: "mon-ads-revshare",
            label: "Partner Revenue Splits",
            href: "/roadmap?module=monetization&section=revshare",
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
          },
          {
            id: "mkt-cmp-ref",
            label: "Referrals & Affiliates",
            href: "/roadmap?module=marketing&section=referrals",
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
          },
          {
            id: "mkt-cms-delivery",
            label: "Delivery Logs",
            href: "/roadmap?module=marketing&section=delivery",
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
          },
          {
            id: "dsc-sch-trending",
            label: "Recommendations & Trending",
            href: "/roadmap?module=discovery&section=trending",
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
          },
          {
            id: "rep-std-qoe",
            label: "Streaming QoE & Completion",
            href: "/roadmap?module=reports&section=qoe",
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
          },
          {
            id: "sys-gen-api",
            label: "API Keys & Webhooks",
            href: "/roadmap?module=settings&section=webhooks",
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
          },
          {
            id: "sys-ops-backup",
            label: "Backup & Restore Drills",
            href: "/roadmap?module=settings&section=dr",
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
  // CR-038: Person (and its Categories/Tags/Collections management) is
  // independent of the Movies library — never resolve person routes to Movies.
  if (
    pathname.startsWith("/content/person") ||
    pathname === "/content/categories" ||
    pathname === "/content/tags" ||
    pathname === "/content/collections" ||
    pathname === "/content/genres"
  ) {
    const person = dockModule.level2.find((item) => item.id === "cnt-person");
    if (person) return person;
  }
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
