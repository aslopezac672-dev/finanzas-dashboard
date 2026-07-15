// Tag — chip pequeño para categorías/estados.
const tones = {
  neutral: "bg-paper-200 text-ink",
  brand: "bg-lime-100 text-lime-700",
  dark: "bg-ink-900 text-paper-100",
  positive: "bg-status-positive-bg text-status-positive",
  negative: "bg-status-negative-bg text-status-negative",
  caution: "bg-status-caution-bg text-status-caution",
};

export default function Tag({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: keyof typeof tones;
}) {
  return (
    <span className={`inline-flex items-center rounded-pill px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}
