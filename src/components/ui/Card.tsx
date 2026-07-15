// Card — contenedor base, borde hairline + sombra suave, hover opcional.
export default function Card({
  children,
  interactive = false,
  className = "",
}: {
  children: React.ReactNode;
  interactive?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-card border border-line bg-surface p-6 shadow-sm transition-shadow ${
        interactive ? "cursor-pointer hover:shadow-md" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
