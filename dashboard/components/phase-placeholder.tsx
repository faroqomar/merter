import Panel from "@/components/panel";
import StatusPill from "@/components/status-pill";

export default function PhasePlaceholder({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Dashboard Surface</p>
          <h1 className="text-3xl font-semibold text-text-strong">{title}</h1>
          <p className="max-w-2xl text-sm leading-6 text-text-muted">{description}</p>
        </div>
        <StatusPill label={`${phase} Scope`} tone="info" />
      </div>

      <Panel className="p-6 sm:p-8">
        <div className="max-w-3xl space-y-4">
          <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Planned Later</p>
          <h2 className="text-2xl font-semibold text-text-strong">
            This route is reserved and navigable, but not implemented in {phase}.
          </h2>
          <p className="text-sm leading-7 text-text-muted">
            The shell, navigation, and route structure are now real so later phases can plug into stable foundations without reworking the dashboard.
          </p>
        </div>
      </Panel>
    </div>
  );
}
