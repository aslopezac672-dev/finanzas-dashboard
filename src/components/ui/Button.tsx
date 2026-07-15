// Button — acción de marca. variant: primary (lime) | secondary (ink) | ghost (outline).
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
};

const sizes = {
  sm: "px-3.5 py-2 text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-7 py-4 text-base",
};

const variants = {
  primary:
    "border border-lime-500 bg-lime-500 text-ink-900 hover:bg-lime-600 hover:border-lime-600",
  secondary:
    "border border-ink-900 bg-ink-900 text-paper-100 hover:bg-ink-700 hover:border-ink-700",
  ghost:
    "border border-ink-900 bg-transparent text-ink hover:bg-lime-100",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: Props) {
  return (
    <button
      className={`inline-flex items-center gap-2 rounded-card font-semibold transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
