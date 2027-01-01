"use client";

import Link from "next/link";
import type { JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { PrepWorkbench } from "@/components/import/prep/prep-workbench";

export default function ImportPrepPage(): JSX.Element {
  return (
    <AdminShell
      title="Data Preparation"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <section className="admin-stack-md" data-testid="import-prep-page">
        <section aria-labelledby="import-prep-heading">
          <h1 id="import-prep-heading" className="admin-page-title">
            Media Data Preparation
          </h1>
          <p className="admin-page-subtitle">
            Fetch Movies or TV Shows from TMDb/OMDb, organize categories, genres, tags, and
            collections without spreadsheets, then export CSV/JSON or import directly as drafts.{" "}
            <Link href="/content/import-wizard">Open Import Wizard</Link>
          </p>
        </section>

        <PrepWorkbench />
      </section>
    </AdminShell>
  );
}
