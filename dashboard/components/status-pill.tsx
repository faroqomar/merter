import { cn } from "@/lib/cn";

const toneClasses = {
  neutral: "border-border-soft bg-muted text-text-muted",
  primary: "border-accent-primary/20 bg-accent-primary/10 text-accent-primary",
  pending: "border-accent-pending/20 bg-accent-pending/10 text-accent-pending",
  success: "border-accent-success/20 bg-accent-success/10 text-accent-success",
  danger: "border-accent-danger/20 bg-accent-danger/10 text-accent-danger",
  info: "border-accent-info/20 bg-accent-info/10 text-accent-info",
} as const;

export default function StatusPill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: keyof typeof toneClasses;
}) {
  return (
    <span
      className={cn("inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold", toneClasses[tone])}
    >
      {label}
    </span>
  );
}
