// IconButton — botón cuadrado solo-ícono para toolbars/headers.
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "ghost" | "dark" | "brand";
  icon: React.ReactNode;
  "aria-label": string;
};

const variants = {
  ghost: "border border-line bg-surface text-ink hover:bg-bg",
  dark: "border border-ink-900 bg-ink-900 text-paper-100 hover:bg-ink-700",
  brand: "border border-lime-500 bg-lime-500 text-ink-900 hover:bg-lime-600",
};

export default function IconButton({ variant = "ghost", icon, className = "", ...rest }: Props) {
  return (
    <button
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-card shadow-sm transition-colors ${variants[variant]} ${className}`}
      {...rest}
    >
      {icon}
    </button>
  );
}
