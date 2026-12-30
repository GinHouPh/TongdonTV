import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminIcon, type AdminIconName } from "@/components/admin-icons";
import { getLevel2Icon, getLevel3Icon } from "@/components/admin-shell";
import { ADMIN_NAVIGATION_TREE } from "@/lib/admin-navigation";

const ALL_ADMIN_ICON_NAMES: readonly AdminIconName[] = [
  "dashboard",
  "content",
  "experience",
  "infra",
  "customers",
  "subscriptions",
  "finance",
  "rights",
  "admin",
  "live",
  "monetization",
  "marketing",
  "discovery",
  "reports",
  "settings",
  "movies",
  "tv",
  "videos",
  "shorts",
  "import",
  "persons",
  "assets",
  "publishing",
  "builder",
  "navigation",
  "appearance",
  "fonts",
  "jobs",
  "providers",
  "health",
  "support",
  "entitlements",
  "invoices",
  "geo",
  "licensing",
  "rbac",
  "security",
  "audit",
  "epg",
  "ads",
  "notifications",
  "moderation",
  "custom_reports",
  "backups",
  "collections",
  "genres",
  "tags",
  "categories",
  "create_draft",
  "seasons",
  "episodes",
  "review",
  "approve",
  "published",
];

describe("CR-052 Unique identity icons across Admin navigation", () => {
  it("renders a unique SVG glyph for every AdminIconName", () => {
    const seen = new Map<string, AdminIconName>();
    for (const name of ALL_ADMIN_ICON_NAMES) {
      const { container } = render(<AdminIcon name={name} />);
      const svg = container.querySelector("svg")?.innerHTML.trim() ?? "";
      expect(svg.length).toBeGreaterThan(0);
      const prev = seen.get(svg);
      expect(prev, `Icon "${name}" duplicates SVG of "${prev}"`).toBeUndefined();
      seen.set(svg, name);
    }
  });

  it("assigns a distinct icon to every Level-2 item within each Level-1 module", () => {
    for (const mod of ADMIN_NAVIGATION_TREE) {
      const seen = new Map<AdminIconName, string>();
      for (const item of mod.level2) {
        const iconName = getLevel2Icon(item.id, mod.icon);
        const prev = seen.get(iconName);
        expect(
          prev,
          `Module "${mod.id}": Level-2 "${item.id}" (${item.label}) shares icon "${iconName}" with "${prev}"`,
        ).toBeUndefined();
        seen.set(iconName, item.id);
      }
    }
  });

  it("assigns a distinct icon to every Level-3 item within Content Studio and App Experience", () => {
    const targetModules = ADMIN_NAVIGATION_TREE.filter(
      (m) => m.id === "content" || m.id === "experience",
    );
    for (const mod of targetModules) {
      for (const l2 of mod.level2) {
        const l2Icon = getLevel2Icon(l2.id, mod.icon);
        const seen = new Map<AdminIconName, string>();
        for (const l3 of l2.level3) {
          const iconName = getLevel3Icon(l3, l2Icon);
          const prev = seen.get(iconName);
          expect(
            prev,
            `Module "${mod.id}" > "${l2.id}": Level-3 "${l3.id}" (${l3.label}) shares icon "${iconName}" with "${prev}"`,
          ).toBeUndefined();
          seen.set(iconName, l3.id);
        }
      }
    }
  });
});
