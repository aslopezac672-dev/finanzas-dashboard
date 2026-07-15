// ProgressBar — barra de progreso (meta de ahorro/presupuesto), relleno lime.
export default function ProgressBar({
  value,
  max = 100,
  label,
  sublabel,
}: {
  value: number;
  max?: number;
  label?: string;
  sublabel?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex w-full flex-col gap-2">
      {label && (
        <div className="flex justify-between">
          <span className="text-sm font-semibold text-ink">{label}</span>
          <span className="text-sm text-muted">{sublabel || `${pct}%`}</span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-pill bg-paper-200">
        <div
          className="h-full rounded-pill bg-lime-500 transition-[width]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
