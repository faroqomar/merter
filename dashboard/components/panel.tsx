import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export default function Panel({
  children,
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-border-soft bg-panel shadow-panel", className)}>
      {children}
    </section>
  );
}
