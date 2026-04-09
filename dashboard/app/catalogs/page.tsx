import type { Metadata } from "next";

import PhasePlaceholder from "@/components/phase-placeholder";

export const metadata: Metadata = {
  title: "Catalog Browser",
  description: "Browse generated PDF catalogs, preview output, and trigger safe regeneration against the catalog workflow.",
};

export default function CatalogsPage() {
  return (
    <PhasePlaceholder
      title="Catalog Browser"
      phase="Phase 6"
      description="Browse generated PDF catalogs, preview output, and trigger safe regeneration against the catalog workflow."
    />
  );
}
