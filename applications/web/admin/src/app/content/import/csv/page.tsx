"use client";

import type { JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { CsvImportWizard } from "@/components/import/csv-import-wizard";

export default function CsvImportPage(): JSX.Element {
  return (
    <AdminShell
      title="CSV Import"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <CsvImportWizard />
    </AdminShell>
  );
}
