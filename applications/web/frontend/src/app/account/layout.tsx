import type { JSX, ReactNode } from "react";
import { buildPrivateNoIndexMetadata } from "@/lib/seo";

export const metadata = buildPrivateNoIndexMetadata("Account & Devices");

export default function AccountLayout({ children }: { children: ReactNode }): JSX.Element {
  return <>{children}</>;
}
