import type { JSX, ReactNode } from "react";
import { buildPrivateNoIndexMetadata } from "@/lib/seo";

export const metadata = buildPrivateNoIndexMetadata("Viewer Profiles");

export default function ProfilesLayout({ children }: { children: ReactNode }): JSX.Element {
  return <>{children}</>;
}
