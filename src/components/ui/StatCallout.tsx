// StatCallout — número hero (saldo/gasto) con regla lime y label eyebrow.
export default function StatCallout({
  label,
  value,
  delta,
  deltaTone = "positive",
}: {
  label: string;
  value: React.ReactNode;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
}) {
  const deltaClass = {
    positive: "text-status-positive",
    negative: "text-status-negative",
    neutral: "text-muted",
  }[deltaTone];

  return (
    <div className="flex flex-col gap-2">
      <div className="h-[3px] w-7 bg-lime-500" />
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{label}</span>
      <span className="font-display text-4xl font-bold tabular-nums text-ink">{value}</span>
      {delta && <span className={`text-sm font-semibold ${deltaClass}`}>{delta}</span>}
    </div>
  );
}
