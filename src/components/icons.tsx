// Iconos de línea (SVG inline) usados en el shell del dashboard.
// Todos heredan el color vía `currentColor` y aceptan className.

type P = { className?: string };
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const IconPanel = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const IconImportar = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
);

export const IconMovimientos = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 9h18" />
    <path d="M9 4v16" />
  </svg>
);

export const IconCuentas = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const IconAhorro = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <path d="M12 3l2.2 5.2L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.8-.8z" />
  </svg>
);

export const IconInversion = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <path d="m3 17 6-6 4 4 8-8" />
    <path d="M21 7v5h-5" />
  </svg>
);

export const IconPresupuesto = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <path d="M12 3v9l6 3" />
    <circle cx="12" cy="12" r="9" />
  </svg>
);

export const IconAjustes = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 2.6 14H2.5a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4 7.6l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 4.6V4.5a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8Z" />
  </svg>
);

export const IconSearch = ({ className }: P) => (
  <svg {...base} className={className} width="18" height="18">
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

export const IconHeart = ({ className }: P) => (
  <svg {...base} className={className} width="18" height="18">
    <path d="M12 20s-7-4.5-9.5-8.5C1 9 2 5.5 5.2 5.5c2 0 3.2 1.3 3.8 2.3.6-1 1.8-2.3 3.8-2.3C19 5.5 20 9 21.5 11.5 19 15.5 12 20 12 20Z" />
  </svg>
);

export const IconPie = ({ className }: P) => (
  <svg {...base} className={className} width="18" height="18">
    <path d="M12 3v9h9" />
    <path d="M21 12a9 9 0 1 1-9-9" />
  </svg>
);

export const IconMenu = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <path d="M3 6h18" />
    <path d="M3 12h18" />
    <path d="M3 18h18" />
  </svg>
);

export const IconClose = ({ className }: P) => (
  <svg {...base} className={className} width="20" height="20">
    <path d="M6 6l12 12" />
    <path d="M18 6 6 18" />
  </svg>
);
