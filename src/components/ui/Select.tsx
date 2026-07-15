// Select — dropdown nativo con el mismo tratamiento visual que Input.
type Props = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  options: { value: string; label: string }[];
};

export default function Select({ label, options, id, className = "", ...rest }: Props) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-semibold text-ink">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`w-full rounded-card border border-line bg-surface px-3.5 py-3 text-sm text-ink outline-none focus:border-ink-900 ${className}`}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
