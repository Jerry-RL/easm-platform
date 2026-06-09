interface StatusBadgeProps {
  status: string;
  labels: Record<string, string>;
  colors?: Record<string, string>;
}

const DEFAULT_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  running: "bg-blue-100 text-blue-700",
  completed: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
  cancelled: "bg-slate-100 text-slate-600",
  confirmed: "bg-emerald-100 text-emerald-700",
  pending_confirm: "bg-amber-100 text-amber-700",
  discovered: "bg-blue-100 text-blue-700",
  ignored: "bg-slate-100 text-slate-500",
  offline: "bg-slate-100 text-slate-500",
};

const StatusBadge = ({ status, labels, colors = DEFAULT_COLORS }: StatusBadgeProps) => {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || "bg-slate-100 text-slate-600"}`}
    >
      {labels[status] || status}
    </span>
  );
};

export default StatusBadge;
