export const navigationItems = [
  {
    href: "/",
    label: "Overview",
    description: "System health, queue pressure, and recent activity.",
    phase: "Phase 4",
    icon: "layout-dashboard",
  },
  {
    href: "/review",
    label: "Review",
    description: "Approve, decline, and edit queued posts.",
    phase: "Phase 5",
    icon: "panel-left-close",
  },
  {
    href: "/posts",
    label: "Posts",
    description: "Searchable post history and re-queue tooling.",
    phase: "Phase 5",
    icon: "rows-3",
  },
  {
    href: "/channels",
    label: "Channels",
    description: "Flow configuration, channel routing, and pricing rules.",
    phase: "Phase 7",
    icon: "git-branch",
  },
  {
    href: "/catalogs",
    label: "Catalogs",
    description: "Daily catalog archive and manual regeneration.",
    phase: "Phase 6",
    icon: "book-image",
  },
  {
    href: "/settings",
    label: "Settings",
    description: "Global defaults, prompts, and connection settings.",
    phase: "Phase 7",
    icon: "sliders-horizontal",
  },
] as const;
