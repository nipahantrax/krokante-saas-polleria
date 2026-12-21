import { TenantConfig } from '../data/menuData';

interface BrandLogoProps {
  tenant: TenantConfig;
  compact?: boolean;
  showGreeting?: boolean;
  tableNumber?: number | null;
}

export function BrandLogo({
  tenant,
  compact = false,
  showGreeting = true,
  tableNumber = null,
}: BrandLogoProps) {
  const gradId = `krokanteBrandGrad-${tenant.slug}`;
  const goldId = `krokanteGoldGrad-${tenant.slug}`;

  return (
    <div className="brand-identity">
      <div className="brand-emblem" aria-hidden="true">
        {tenant.logoUrl ? (
          <img
            src={tenant.logoUrl}
            alt={`Logo de ${tenant.name}`}
            className="brand-emblem-photo"
          />
        ) : (
          <svg viewBox="0 0 64 64" fill="none" className="brand-emblem-svg">
            <defs>
              <linearGradient
                id={gradId}
                x1="6"
                y1="4"
                x2="58"
                y2="60"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="var(--brand-red)" />
                <stop offset="100%" stopColor="var(--brand-red-deep)" />
              </linearGradient>
              <linearGradient
                id={goldId}
                x1="16"
                y1="12"
                x2="48"
                y2="50"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="52%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${gradId})`} />
            <rect
              x="4.5"
              y="4.5"
              width="55"
              height="55"
              rx="14.5"
              stroke="#FFFFFF"
              strokeOpacity="0.24"
              strokeWidth="1.2"
            />
            {/* Minimalist geometric flame-crown crest */}
            <path
              d="M32 11c1.8 4.4 5.5 7.4 7.7 11.4 1.3 2.4 2.1 5 2 7.8 2.4-1.5 3.9-4 4.1-7.2 3.1 3.7 4.9 8.2 4.9 13.1C50.7 45.4 42.4 52 32 52S13.3 45.4 13.3 36.1c0-6.5 3.4-11.8 8.7-15.4.1 3.1 1.4 5.5 3.4 7.2-.2-3.3.5-6.7 2.4-10.1C29.1 15.4 30.7 13.1 32 11Z"
              fill={`url(#${goldId})`}
            />
            {/* Precision chevron negative-space cutout */}
            <path
              d="M32 27.5L39.6 38.8c.7 1.1.3 2.5-.8 3.2-2.1 1.4-4.4 2-6.8 2s-4.7-.6-6.8-2c-1.1-.7-1.5-2.1-.8-3.2L32 27.5Z"
              fill="var(--brand-red-deep)"
            />
            {/* Clean golden-white peak emblem */}
            <path
              d="M27.2 39.2L32 32.1l4.8 7.1a8.2 8.2 0 0 1-9.6 0Z"
              fill="#FFF8F0"
            />
          </svg>
        )}
      </div>

      <div className="brand-greeting">
        {showGreeting && !compact && (
          <span className="greeting-line">
            {tableNumber ? `¡Bienvenido, Mesa #${tableNumber}!` : tenant.greeting}
          </span>
        )}
        <div className="brand-title-row">
          <span className="brand-wordmark">{tenant.name}</span>
          {!compact && <span className="brand-saas-pill">{tenant.badgeLabel}</span>}
          {!compact && (
            <span
              className={`store-status-dot-pill ${
                tenant.isOpen ? 'is-open' : 'is-closed'
              }`}
            >
              {tenant.isOpen ? 'Abierto' : 'Cerrado'}
            </span>
          )}
        </div>
        {!compact && <p className="slogan-line">{tenant.slogan}</p>}
      </div>
    </div>
  );
}
