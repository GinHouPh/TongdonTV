"use client";

import type { JSX } from "react";
import { usePathname } from "next/navigation";
import type { ExperienceBootstrapDto } from "@tongdontv/react-shared-models";
import {
  buildDesktopNavigation,
  desktopAccentColor,
  parseDesktopPageTarget,
} from "@/lib/desktop-experience";
import { DesktopHeader } from "@/components/desktop-chrome";

export interface ConsumerNavProps {
  bootstrap?: ExperienceBootstrapDto | null;
  activePageSlug?: string;
}

export function ConsumerNav({ bootstrap, activePageSlug }: ConsumerNavProps): JSX.Element {
  const pathname = usePathname() || "/browse";
  const derivedSlug = activePageSlug ?? parseDesktopPageTarget(pathname).pageSlug;
  const navigation = buildDesktopNavigation(bootstrap?.navigation);
  const accentColor = desktopAccentColor(bootstrap?.appearance);

  return (
    <DesktopHeader
      header={bootstrap?.navigation?.header}
      navigation={navigation}
      activePageSlug={derivedSlug}
      accentColor={accentColor}
      visible
    />
  );
}
