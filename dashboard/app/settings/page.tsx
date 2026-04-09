import type { Metadata } from "next";

import PhasePlaceholder from "@/components/phase-placeholder";

export const metadata: Metadata = {
  title: "Settings",
  description: "Adjust global prompts, defaults, schedules, and connection health once settings move into the dashboard.",
};

export default function SettingsPage() {
  return (
    <PhasePlaceholder
      title="Settings"
      phase="Phase 7"
      description="Adjust global prompts, defaults, schedules, and connection health once settings move into the dashboard."
    />
  );
}
