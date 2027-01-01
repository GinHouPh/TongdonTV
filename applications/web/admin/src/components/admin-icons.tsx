import type { JSX } from "react";

export type AdminIconName =
  | "dashboard"
  | "content"
  | "experience"
  | "infra"
  | "customers"
  | "subscriptions"
  | "finance"
  | "rights"
  | "admin"
  | "live"
  | "monetization"
  | "marketing"
  | "discovery"
  | "reports"
  | "settings"
  | "movies"
  | "tv"
  | "videos"
  | "shorts"
  | "import"
  | "persons"
  | "assets"
  | "publishing"
  | "builder"
  | "navigation"
  | "appearance"
  | "fonts"
  | "jobs"
  | "providers"
  | "health"
  | "support"
  | "entitlements"
  | "invoices"
  | "geo"
  | "licensing"
  | "rbac"
  | "security"
  | "audit"
  | "epg"
  | "ads"
  | "notifications"
  | "moderation"
  | "custom_reports"
  | "backups"
  | "collections"
  | "genres"
  | "tags"
  | "categories"
  | "create_draft"
  | "seasons"
  | "episodes"
  | "review"
  | "approve"
  | "published"
  | "import_prep"
  | "media_manager";

export function AdminBrandMark(): JSX.Element {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="admin-brand-svg"
    >
      <rect x="2" y="2" width="20" height="20" rx="6" fill="var(--theme-accent, #e11d48)" />
      <path d="M8 8.5H16M12 8.5V16.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="15" y="14" width="3" height="3" rx="1" fill="#ffffff" />
    </svg>
  );
}

export function PaletteSwatchIcon(): JSX.Element {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="9.5" cy="9.5" r="1.4" fill="currentColor" />
      <circle cx="14.5" cy="9.5" r="1.4" fill="currentColor" />
      <circle cx="9" cy="14" r="1.4" fill="currentColor" />
      <circle cx="15" cy="14" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function AdminIcon({ name }: { name: AdminIconName }): JSX.Element {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="9" rx="2" />
          <rect x="14" y="3" width="7" height="5" rx="2" />
          <rect x="14" y="12" width="7" height="9" rx="2" />
          <rect x="3" y="16" width="7" height="5" rx="2" />
        </svg>
      );
    case "content":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M10 9.5L15 12L10 14.5V9.5Z" />
        </svg>
      );
    case "experience":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M7 20H17M12 16V20" />
        </svg>
      );
    case "infra":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <circle cx="7" cy="7" r="1" />
          <circle cx="7" cy="17" r="1" />
        </svg>
      );
    case "customers":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 19C3 15.8 5.7 14 9 14C12.3 14 15 15.8 15 19" />
          <circle cx="17" cy="9.5" r="2.5" />
          <path d="M16.5 14.5C19 14.8 21 16.3 21 19" />
        </svg>
      );
    case "subscriptions":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M3 10H21M7 15H11" />
        </svg>
      );
    case "finance":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M14.5 9.5C14.5 8.1 13.4 7.5 12 7.5C10.5 7.5 9.5 8.2 9.5 9.3C9.5 10.7 11 11.2 12 11.5C13.3 11.9 14.5 12.4 14.5 13.8C14.5 15.1 13.4 15.8 12 15.8C10.5 15.8 9.4 15.1 9.3 13.8M12 6V17.5" />
        </svg>
      );
    case "rights":
      return (
        <svg {...common}>
          <path d="M12 3L4 6.5V12C4 16.8 7.4 20.5 12 21.5C16.6 20.5 20 16.8 20 12V6.5L12 3Z" />
          <path d="M9.5 12L11.2 13.8L15 10" />
        </svg>
      );
    case "admin":
      return (
        <svg {...common}>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5 19.5C5.6 16.2 8.5 14.5 12 14.5C15.5 14.5 18.4 16.2 19 19.5" />
          <path d="M18 4L19 5L21 3" />
        </svg>
      );
    case "live":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="2.2" />
          <path d="M7.8 16.2A6 6 0 0 1 7.8 7.8M16.2 7.8A6 6 0 0 1 16.2 16.2M4.9 19.1A10 10 0 0 1 4.9 4.9M19.1 4.9A10 10 0 0 1 19.1 19.1" />
        </svg>
      );
    case "monetization":
      return (
        <svg {...common}>
          <path d="M4 17L10 11L14 14.5L20 7.5" />
          <path d="M16 7.5H20V11.5" />
        </svg>
      );
    case "marketing":
      return (
        <svg {...common}>
          <path d="M4 13V9L17 4.5V17.5L4 13Z" />
          <path d="M7.5 14.2L9 19.5H11.5L10.2 15.2" />
        </svg>
      );
    case "discovery":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16L20.5 20.5" />
        </svg>
      );
    case "reports":
      return (
        <svg {...common}>
          <path d="M5 19V11M10 19V7M15 19V13M20 19V5" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4" />
        </svg>
      );
    case "movies":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 4V20M17 4V20M3 8H7M3 12H21M3 16H7M17 8H21M17 16H21" />
        </svg>
      );
    case "tv":
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M8 2.5L12 6L16 2.5M8 21.5H16" />
        </svg>
      );
    case "videos":
      return (
        <svg {...common}>
          <rect x="2.5" y="5.5" width="14" height="13" rx="2" />
          <path d="M16.5 10L21.5 7.5V16.5L16.5 14Z" />
        </svg>
      );
    case "shorts":
      return (
        <svg {...common}>
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M10.5 9.5L15 12L10.5 14.5V9.5Z" />
        </svg>
      );
    case "import":
      return (
        <svg {...common}>
          <path d="M12 3V14M8 10L12 14L16 10" />
          <path d="M4 15V19A2 2 0 0 0 6 21H18A2 2 0 0 0 20 19V15" />
        </svg>
      );
    case "persons":
      return (
        <svg {...common}>
          <circle cx="12" cy="7.5" r="3.5" />
          <path d="M5.5 20C6.2 16.5 8.8 14.5 12 14.5C15.2 14.5 17.8 16.5 18.5 20" />
        </svg>
      );
    case "assets":
      return (
        <svg {...common}>
          <path d="M3 7A2 2 0 0 1 5 5H9.5L11.5 7H19A2 2 0 0 1 21 9V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18V7Z" />
          <circle cx="9.5" cy="12" r="1.3" />
          <path d="M7.5 17L11 13.5L14 16L16.5 14L19 17" />
        </svg>
      );
    case "publishing":
      return (
        <svg {...common}>
          <path d="M12 15V3M8.5 6.5L12 3L15.5 6.5" />
          <path d="M5 13H3V19A2 2 0 0 0 5 21H19A2 2 0 0 0 21 19V13H19" />
          <path d="M8.5 17.5L11 19.5L15.5 15" />
        </svg>
      );
    case "builder":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="6" rx="1.5" />
          <rect x="3" y="12" width="8" height="9" rx="1.5" />
          <rect x="13" y="12" width="8" height="9" rx="1.5" />
        </svg>
      );
    case "navigation":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="4.5" rx="1.5" />
          <path d="M5 13H19M5 18H14" />
        </svg>
      );
    case "appearance":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="9" cy="10" r="1.2" fill="currentColor" />
          <circle cx="15" cy="10" r="1.2" fill="currentColor" />
          <circle cx="12" cy="15" r="1.2" fill="currentColor" />
        </svg>
      );
    case "fonts":
      return (
        <svg {...common}>
          <path d="M4 19L8.5 5L13 19M5.8 14.5H11.2" />
          <path d="M15.5 13.5C15.5 12.1 16.6 11 18 11C19.4 11 20.5 12.1 20.5 13.5V19M20.5 15.5C19.5 15 16 15 16 17.2C16 18.4 17 19 18.2 19C19.5 19 20.5 18 20.5 16.8" />
        </svg>
      );
    case "jobs":
      return (
        <svg {...common}>
          <path d="M12 3L4 7.5L12 12L20 7.5L12 3Z" />
          <path d="M4 12.5L12 17L20 12.5" />
          <path d="M4 17L12 21.5L20 17" />
        </svg>
      );
    case "providers":
      return (
        <svg {...common}>
          <path d="M9 3V8M15 3V8" />
          <path d="M6 8H18V11A6 6 0 0 1 6 11V8Z" />
          <path d="M12 17V21" />
        </svg>
      );
    case "health":
      return (
        <svg {...common}>
          <path d="M3 12H7L9.5 5.5L14 18.5L16.5 12H21" />
        </svg>
      );
    case "support":
      return (
        <svg {...common}>
          <path d="M4 13V11A8 8 0 0 1 20 11V13" />
          <rect x="3" y="13" width="4" height="6" rx="1.5" />
          <rect x="17" y="13" width="4" height="6" rx="1.5" />
          <path d="M17 19A3 3 0 0 1 14 21H12" />
        </svg>
      );
    case "entitlements":
      return (
        <svg {...common}>
          <circle cx="8" cy="14" r="4" />
          <path d="M11.5 11.5L20 3M17 6L19.5 8.5M14.5 8.5L17 11" />
        </svg>
      );
    case "invoices":
      return (
        <svg {...common}>
          <path d="M5 3H19V21L16.5 19L14 21L12 19L10 21L7.5 19L5 21V3Z" />
          <path d="M8.5 8H15.5M8.5 12H15.5M8.5 16H12.5" />
        </svg>
      );
    case "geo":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12H21M12 3C14.5 5.8 15.5 8.8 15.5 12C15.5 15.2 14.5 18.2 12 21C9.5 18.2 8.5 15.2 8.5 12C8.5 8.8 9.5 5.8 12 3Z" />
        </svg>
      );
    case "licensing":
      return (
        <svg {...common}>
          <path d="M6 3H14L18 7V21H6V3Z" />
          <path d="M14 3V7H18" />
          <rect x="9" y="13" width="6" height="5" rx="1" />
          <path d="M10.5 13V11.5A1.5 1.5 0 0 1 13.5 11.5V13" />
        </svg>
      );
    case "rbac":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 19C3.5 16 6 14.5 9 14.5" />
          <rect x="13" y="13" width="8" height="7" rx="1.5" />
          <path d="M15 13V11A2 2 0 0 1 19 11V13" />
        </svg>
      );
    case "security":
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7A4 4 0 0 1 16 7V11" />
          <circle cx="12" cy="16" r="1.2" fill="currentColor" />
        </svg>
      );
    case "audit":
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 2.5H15V5.5H9V2.5Z" />
          <path d="M8.5 10H15.5M8.5 14H15.5M8.5 18H12.5" />
        </svg>
      );
    case "epg":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 2.5V5.5M16 2.5V5.5M3 10H21" />
          <path d="M7 14H11M13 14H17M7 17.5H13" />
        </svg>
      );
    case "ads":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M7 15L9.5 9L12 15M7.8 13.5H11.2" />
          <path d="M14.5 9H16A1.5 1.5 0 0 1 17.5 10.5V13.5A1.5 1.5 0 0 1 16 15H14.5V9Z" />
        </svg>
      );
    case "notifications":
      return (
        <svg {...common}>
          <path d="M6 9A6 6 0 0 1 18 9C18 14 20 16 20 16H4C4 16 6 14 6 9Z" />
          <path d="M10 19A2 2 0 0 0 14 19" />
        </svg>
      );
    case "moderation":
      return (
        <svg {...common}>
          <path d="M5 4V21" />
          <path d="M5 5H18L15.5 9L18 13H5" />
        </svg>
      );
    case "custom_reports":
      return (
        <svg {...common}>
          <path d="M21 12A9 9 0 1 1 12 3V12H21Z" />
          <path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5Z" />
        </svg>
      );
    case "backups":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="6" rx="7.5" ry="3" />
          <path d="M4.5 6V12C4.5 13.7 7.9 15 12 15C16.1 15 19.5 13.7 19.5 12V6" />
          <path d="M4.5 12V18C4.5 19.7 7.9 21 12 21C16.1 21 19.5 19.7 19.5 18V12" />
        </svg>
      );
    case "collections":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="14" height="13" rx="2" />
          <path d="M7 4H19A2 2 0 0 1 21 6V17" />
        </svg>
      );
    case "genres":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="3.5" />
          <rect x="13" y="4.5" width="7" height="7" rx="1.5" />
          <path d="M4.5 19.5L8 13.5L11.5 19.5H4.5Z" />
          <circle cx="16.5" cy="16.5" r="3" />
        </svg>
      );
    case "tags":
      return (
        <svg {...common}>
          <path d="M12 3H5A2 2 0 0 0 3 5V12L11.5 20.5A2 2 0 0 0 14.3 20.5L20.5 14.3A2 2 0 0 0 20.5 11.5L12 3Z" />
          <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" />
        </svg>
      );
    case "categories":
      return (
        <svg {...common}>
          <path d="M4 5V19" />
          <path d="M4 8H10M4 13H10M4 18H10" />
          <rect x="11" y="6" width="9" height="4" rx="1" />
          <rect x="11" y="11" width="9" height="4" rx="1" />
          <rect x="11" y="16" width="9" height="4" rx="1" />
        </svg>
      );
    case "create_draft":
      return (
        <svg {...common}>
          <path d="M14 3H6A2 2 0 0 0 4 5V19A2 2 0 0 0 6 21H18A2 2 0 0 0 20 19V9L14 3Z" />
          <path d="M14 3V9H20" />
          <path d="M12 12V18M9 15H15" />
        </svg>
      );
    case "seasons":
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="4" rx="1.2" />
          <rect x="4" y="10" width="16" height="4" rx="1.2" />
          <rect x="3" y="16" width="18" height="4" rx="1.2" />
        </svg>
      );
    case "episodes":
      return (
        <svg {...common}>
          <path d="M4 6H12M4 12H10M4 18H12" />
          <polygon points="15 8 21 12 15 16 15 8" />
        </svg>
      );
    case "review":
      return (
        <svg {...common}>
          <path d="M2 12S5.5 6 12 6S22 12 22 12S18.5 18 12 18S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case "approve":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.5L11 15L15.5 9.5" />
        </svg>
      );
    case "published":
      return (
        <svg {...common}>
          <path d="M5 12L10 17L20 7" />
          <path d="M3 19H21" />
        </svg>
      );
    case "import_prep":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M3 9.5H21M9 9.5V20M13 13.5H17.5M13 17H16" />
          <path d="M5.5 13.5H6.5M5.5 17H6.5" />
        </svg>
      );
    case "media_manager":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="8" height="16" rx="2" />
          <rect x="13" y="4" width="8" height="10" rx="2" />
          <path d="M13 17H21M13 20H18" />
        </svg>
      );
  }
}

export function BellIcon(): JSX.Element {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9A6 6 0 0 1 18 9C18 14.5 20 16.5 20 16.5H4C4 16.5 6 14.5 6 9Z" />
      <path d="M10 19.5A2 2 0 0 0 14 19.5" />
    </svg>
  );
}

export function SearchIcon(): JSX.Element {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5L21 21" />
    </svg>
  );
}

export function PanelToggleIcon(): JSX.Element {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9 4V20" />
    </svg>
  );
}

export function SignOutIcon(): JSX.Element {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function FilterSlidersIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="7" y1="12" x2="17" y2="12" />
      <line x1="10" y1="18" x2="14" y2="18" />
    </svg>
  );
}

export function EditPencilIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function EyePreviewIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

export function CheckPublishIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconSvg({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function SendReviewIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M22 2L11 13" />
      <path d="M22 2L15 22L11 13L2 9Z" />
    </IconSvg>
  );
}

export function ApproveCheckIcon(): JSX.Element {
  return (
    <IconSvg>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5L11 15L15.5 9.5" />
    </IconSvg>
  );
}

export function PublishRocketIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M12 15V3M8 7L12 3L16 7" />
      <path d="M4 15V19A2 2 0 0 0 6 21H18A2 2 0 0 0 20 19V15" />
    </IconSvg>
  );
}

export function SendDraftIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M9 14L4 9L9 4" />
      <path d="M4 9H10A8 8 0 0 1 18 17V20H20V17A10 10 0 0 0 10 7H4Z" />
    </IconSvg>
  );
}

export function GlobeTerritoryIcon(): JSX.Element {
  return (
    <IconSvg>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12H21M12 3C14 5.5 15 8.5 15 12C15 15.5 14 18.5 12 21C10 18.5 9 15.5 9 12C9 8.5 10 5.5 12 3Z" />
    </IconSvg>
  );
}

export function ImportDownloadIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M12 3V15M8 11L12 15L16 11" />
      <path d="M4 17V19A2 2 0 0 0 6 21H18A2 2 0 0 0 20 19V17" />
    </IconSvg>
  );
}

export function PlusCreateIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M12 5V19M5 12H19" />
    </IconSvg>
  );
}

export function SelectAllIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M9 6H21M9 12H21M9 18H21" />
      <path d="M3 6L4.5 7.5L8 3.5M3 12L4.5 13.5L8 9.5M3 18L4.5 19.5L8 15.5" />
    </IconSvg>
  );
}

export function MonitorDeviceIcon(): JSX.Element {
  return (
    <IconSvg>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20H16M12 16V20" />
    </IconSvg>
  );
}

export function MobileDeviceIcon(): JSX.Element {
  return (
    <IconSvg>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5H13" />
    </IconSvg>
  );
}

export function TabletDeviceIcon(): JSX.Element {
  return (
    <IconSvg>
      <rect x="4.5" y="2.5" width="15" height="19" rx="2.5" />
      <path d="M11 18.5H13" />
    </IconSvg>
  );
}

export function TvDeviceIcon(): JSX.Element {
  return (
    <IconSvg>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path d="M8 21H16M12 17V21M17 2.8L12 5L7 2.8" />
    </IconSvg>
  );
}

export function ChevronDownIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M6 9L12 15L18 9" />
    </IconSvg>
  );
}

export function ChevronRightIcon(): JSX.Element {
  return (
    <IconSvg>
      <path d="M9 6L15 12L9 18" />
    </IconSvg>
  );
}

export function DragHandleIcon(): JSX.Element {
  return (
    <IconSvg>
      <circle cx="9" cy="6" r="1" fill="currentColor" />
      <circle cx="15" cy="6" r="1" fill="currentColor" />
      <circle cx="9" cy="12" r="1" fill="currentColor" />
      <circle cx="15" cy="12" r="1" fill="currentColor" />
      <circle cx="9" cy="18" r="1" fill="currentColor" />
      <circle cx="15" cy="18" r="1" fill="currentColor" />
    </IconSvg>
  );
}

export function TrashDeleteIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
}

