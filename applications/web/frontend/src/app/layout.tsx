import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import "@tongdontv/design-tokens/css";
import "@tongdontv/react-design-system/styles.css";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "TongdonTV",
  description: "Films and series on every screen.",
};

export default function RootLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
