"use client";

import type { JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { ProviderImportWizard } from "@/components/import/provider-import-wizard";

export default function OmdbImportPage(): JSX.Element {
  return (
    <AdminShell
      title="OMDb Import"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <ProviderImportWizard source="omdb" />
    </AdminShell>
  );
}
