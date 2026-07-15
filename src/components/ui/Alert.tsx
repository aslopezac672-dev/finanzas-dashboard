// Alert — banner en línea para mensajes/errores, tono directo y sin jerga.
const tones = {
  neutral: "bg-paper-200 border-ink-500 text-ink",
  positive: "bg-status-positive-bg border-status-positive text-status-positive",
  negative: "bg-status-negative-bg border-status-negative text-status-negative",
  caution: "bg-status-caution-bg border-status-caution text-status-caution",
};

export default function Alert({
  children,
  tone = "neutral",
  title,
}: {
  children: React.ReactNode;
  tone?: keyof typeof tones;
  title?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 rounded-sm border-l-[3px] px-4 py-3.5 ${tones[tone]}`}>
      {title && <span className="text-xs font-semibold">{title}</span>}
      <span className="text-sm text-ink">{children}</span>
    </div>
  );
}
