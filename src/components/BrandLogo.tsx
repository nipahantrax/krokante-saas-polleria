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
          <svg viewBox="0 0 56 56" fill="none" className="brand-emblem-svg">
            <rect
              x="2"
              y="2"
              width="52"
              height="52"
              rx="15"
              fill="var(--brand-red)"
            />
            <rect
              x="4.5"
              y="4.5"
              width="47"
              height="47"
              rx="12.5"
              stroke="#FFFFFF"
              strokeOpacity="0.26"
              strokeWidth="1.2"
            />
            {/* Corona / Cresta Dorada */}
            <path
              d="M19.5 16.5L24.2 21L28 14.5L31.8 21L36.5 16.5L35 24H21L19.5 16.5Z"
              fill="#FBBF24"
            />
            {/* Emblema Pollería */}
            <path
              d="M28 25.5C34.2 25.5 39 29.9 39 35.4C39 40.8 34.3 44.5 28 44.5C21.7 44.5 17 40.8 17 35.4C17 29.9 21.8 25.5 28 25.5Z"
              fill="#FFF8F0"
            />
            <circle cx="24.2" cy="33.5" r="1.8" fill="var(--brand-red-deep)" />
            <circle cx="31.8" cy="33.5" r="1.8" fill="var(--brand-red-deep)" />
            <path d="M28 35.2L31.4 38L28 40.5L24.6 38L28 35.2Z" fill="#EA580C" />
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
          <span className="brand-saas-pill">{tenant.badgeLabel}</span>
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
