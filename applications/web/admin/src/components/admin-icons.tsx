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
  | "settings";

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

