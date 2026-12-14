import type { JSX, ReactNode } from "react";
import { buildPrivateNoIndexMetadata } from "@/lib/seo";

export const metadata = buildPrivateNoIndexMetadata("Account Recovery");

export default function RecoverLayout({ children }: { children: ReactNode }): JSX.Element {
  return <>{children}</>;
}
