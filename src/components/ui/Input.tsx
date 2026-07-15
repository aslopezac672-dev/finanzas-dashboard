// Input — campo de texto con label/helper/error opcionales.
type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  helper?: string;
  error?: string;
  prefix?: string;
};

export default function Input({ label, helper, error, prefix, className = "", id, ...rest }: Props) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-semibold text-ink">
          {label}
        </label>
      )}
      <div
        className={`flex items-center gap-1.5 rounded-card border bg-surface px-3.5 ${
          error ? "border-status-negative" : "border-line focus-within:border-ink-900"
        }`}
      >
        {prefix && <span className="text-sm text-muted">{prefix}</span>}
        <input
          id={id}
          className={`w-full border-none bg-transparent py-3 text-sm text-ink outline-none placeholder:text-muted ${className}`}
          {...rest}
        />
      </div>
      {(helper || error) && (
        <span className={`text-xs ${error ? "text-status-negative" : "text-muted"}`}>
          {error || helper}
        </span>
      )}
    </div>
  );
}
