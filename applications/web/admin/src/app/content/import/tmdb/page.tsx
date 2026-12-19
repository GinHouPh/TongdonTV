"use client";

import type { JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { ProviderImportWizard } from "@/components/import/provider-import-wizard";

export default function TmdbImportPage(): JSX.Element {
  return (
    <AdminShell
      title="TMDb Import"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <ProviderImportWizard source="tmdb" />
    </AdminShell>
  );
}
