import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calculator,
  ChefHat,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PlusCircle,
  Settings,
  ShieldCheck,
  UserCheck,
  Utensils,
} from 'lucide-react';
import { TenantConfig } from '../data/menuData';
import {
  authenticateBusiness,
  createTenant,
  loadTenants,
  saveBusinessSession,
} from '../utils/tenantStore';

export type StationTarget = 'mesero' | 'caja' | 'cocina' | 'panel';

interface BusinessLoginViewProps {
  initialStation?: StationTarget;
  onAuthenticated: (tenant: TenantConfig, targetStation: StationTarget) => void;
  onGoToPublicMenu: (slug?: string) => void;
}

export function BusinessLoginView({
  initialStation = 'caja',
  onAuthenticated,
  onGoToPublicMenu,
}: BusinessLoginViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [station, setStation] = useState<StationTarget>(initialStation);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Registro de nueva pollería
  const [regName, setRegName] = useState('');
  const [regUser, setRegUser] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('76264631');
  const [regColor, setRegColor] = useState('#d62027');

  const availableTenants = loadTenants();

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = authenticateBusiness(username, password);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setErrorMsg('');
    onAuthenticated(res.tenant, station);
  };

  const handleQuickDemoLogin = (tenant: TenantConfig) => {
    const res = authenticateBusiness(tenant.ownerUsername, tenant.ownerPassword);
    if (res.ok) {
      setErrorMsg('');
      onAuthenticated(res.tenant, station);
    }
  };

  const handleRegisterSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      setErrorMsg('Ingresa el nombre comercial de tu pollería.');
      return;
    }
    const cleanU = regUser.trim().toLowerCase().replace(/\s+/g, '');
    if (cleanU.length < 3) {
      setErrorMsg('El usuario debe tener al menos 3 caracteres sin espacios.');
      return;
    }
    if (
      availableTenants.some(
        (t) => t.ownerUsername.toLowerCase() === cleanU || t.slug === cleanU
      )
    ) {
      setErrorMsg('Ese nombre de usuario ya está ocupado por otro negocio.');
      return;
    }
    if (regPass.trim().length < 4) {
      setErrorMsg('La contraseña debe tener al menos 4 caracteres.');
      return;
    }

    const created = createTenant({
      name: regName.trim(),
      username: cleanU,
      password: regPass.trim(),
      whatsappLocal: regWhatsapp,
      primaryColor: regColor,
    });

    saveBusinessSession({
      tenantSlug: created.slug,
      username: created.ownerUsername,
      loginAt: Date.now(),
    });
    setErrorMsg('');
    onAuthenticated(created, station);
  };

  const stationTitle =
    station === 'mesero'
      ? 'Estación de Mesero y Salón (/mesero)'
      : station === 'caja'
      ? 'Terminal POS de Caja (/caja)'
      : station === 'cocina'
      ? 'Monitor de Comandas Cocina (/cocina)'
      : 'Administración y Menú (/panel)';

  return (
    <div className="biz-auth-shell">
      <div className="biz-auth-topbar">
        <button
          type="button"
          className="biz-back-link"
          onClick={() => onGoToPublicMenu()}
        >
          <ArrowLeft size={16} />
          <span>Ir al Menú de Clientes</span>
        </button>
        <span className="biz-cloud-badge">KROKANTE CLOUD • ESTACIONES</span>
      </div>

      <div className="biz-auth-card">
        <div className="biz-auth-brand">
          <div className="biz-auth-icon">
            {station === 'mesero' ? (
              <Utensils size={28} />
            ) : station === 'caja' ? (
              <Calculator size={28} />
            ) : station === 'cocina' ? (
              <ChefHat size={30} />
            ) : (
              <Settings size={28} />
            )}
          </div>
          <div>
            <span className="biz-eyebrow">ACCESO PRIVADO POR RESTAURANTE</span>
            <h1 className="biz-auth-title">{stationTitle}</h1>
            <p className="biz-auth-subtitle">
              Elige tu estación de trabajo e ingresa con el usuario y contraseña de tu
              pollería.
            </p>
          </div>
        </div>

        {/* Selector de Estación Operativa al iniciar sesión (4 roles del restaurante) */}
        <div className="biz-station-picker is-four-cols" role="group" aria-label="Elegir estación">
          <button
            type="button"
            className={`biz-station-pill ${station === 'mesero' ? 'is-active' : ''}`}
            onClick={() => setStation('mesero')}
          >
            <Utensils size={14} />
            <span>Mesero</span>
          </button>
          <button
            type="button"
            className={`biz-station-pill ${station === 'caja' ? 'is-active' : ''}`}
            onClick={() => setStation('caja')}
          >
            <Calculator size={14} />
            <span>Caja POS</span>
          </button>
          <button
            type="button"
            className={`biz-station-pill ${station === 'cocina' ? 'is-active' : ''}`}
            onClick={() => setStation('cocina')}
          >
            <ChefHat size={14} />
            <span>Cocina</span>
          </button>
          <button
            type="button"
            className={`biz-station-pill ${station === 'panel' ? 'is-active' : ''}`}
            onClick={() => setStation('panel')}
          >
            <Settings size={14} />
            <span>Admin</span>
          </button>
        </div>

        <div className="biz-auth-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`biz-mode-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
          >
            <KeyRound size={15} /> Iniciar Sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`biz-mode-tab ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
          >
            <PlusCircle size={15} /> Registrar Pollería
          </button>
        </div>

        {mode === 'login' ? (
          <form className="biz-auth-form" onSubmit={handleLoginSubmit}>
            <label className="form-field-label">
              <span>Usuario del negocio</span>
              <div className="biz-input-wrap">
                <UserCheck size={16} className="biz-input-icon" />
                <input
                  type="text"
                  autoComplete="username"
                  className="form-text-input with-left-icon"
                  placeholder="Ej. krokante o donpepe"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
            </label>

            <label className="form-field-label">
              <span>Contraseña</span>
              <div className="biz-input-wrap">
                <Lock size={16} className="biz-input-icon" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="form-text-input with-left-icon with-right-icon"
                  placeholder="Ingresa tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="biz-pass-toggle"
                  aria-label={showPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                  onClick={() => setShowPass((v) => !v)}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {errorMsg && <p className="pin-error-msg">{errorMsg}</p>}

            <button type="submit" className="biz-submit-btn">
              <Lock size={16} />
              <span>
                Entrar a{' '}
                {station === 'mesero'
                  ? 'Estación de Mesero'
                  : station === 'caja'
                  ? 'Caja POS'
                  : station === 'cocina'
                  ? 'Monitor de Cocina'
                  : 'Administración'}
              </span>
            </button>

            {/* Accesos Demo Rápidos para probar separación por cuenta */}
            <div className="biz-demo-box">
              <div className="biz-demo-head">
                <ShieldCheck size={15} />
                <span>Cuentas demo listas para entrar en 1 clic:</span>
              </div>
              <div className="biz-demo-grid">
                {availableTenants.slice(0, 4).map((t) => (
                  <button
                    key={t.slug}
                    type="button"
                    className="biz-demo-account-btn"
                    onClick={() => handleQuickDemoLogin(t)}
                  >
                    <span
                      className="biz-demo-dot"
                      style={{ backgroundColor: t.primaryColor }}
                    />
                    <div className="biz-demo-meta">
                      <strong>{t.name}</strong>
                      <small>
                        Usuario: <code>{t.ownerUsername}</code> • Clave:{' '}
                        <code>{t.ownerPassword}</code>
                      </small>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </form>
        ) : (
          <form className="biz-auth-form" onSubmit={handleRegisterSubmit}>
            <label className="form-field-label">
              <span>Nombre comercial de la pollería *</span>
              <div className="biz-input-wrap">
                <Building2 size={16} className="biz-input-icon" />
                <input
                  type="text"
                  className="form-text-input with-left-icon"
                  placeholder="Ej. Pollería El Dorado"
                  value={regName}
                  maxLength={32}
                  onChange={(e) => setRegName(e.target.value)}
                  required
                />
              </div>
            </label>

            <div className="checkout-grid-2">
              <label className="form-field-label">
                <span>Usuario de acceso *</span>
                <input
                  type="text"
                  className="form-text-input"
                  placeholder="Ej. eldorado"
                  value={regUser}
                  maxLength={28}
                  onChange={(e) =>
                    setRegUser(e.target.value.toLowerCase().replace(/\s+/g, ''))
                  }
                  required
                />
              </label>

              <label className="form-field-label">
                <span>Contraseña *</span>
                <input
                  type="password"
                  className="form-text-input"
                  placeholder="Mín. 4 caracteres"
                  value={regPass}
                  maxLength={32}
                  onChange={(e) => setRegPass(e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="checkout-grid-2">
              <label className="form-field-label">
                <span>WhatsApp pedidos (+591)</span>
                <input
                  type="tel"
                  className="form-text-input"
                  placeholder="76264631"
                  value={regWhatsapp}
                  maxLength={12}
                  onChange={(e) => setRegWhatsapp(e.target.value.replace(/\D/g, ''))}
                />
              </label>

              <label className="form-field-label">
                <span>Color de marca</span>
                <div className="color-picker-row" style={{ minHeight: 44 }}>
                  {['#d62027', '#c2410c', '#15803d', '#1d4ed8'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`color-swatch ${regColor === hex ? 'is-selected' : ''}`}
                      style={{ backgroundColor: hex }}
                      onClick={() => setRegColor(hex)}
                    />
                  ))}
                  <input
                    type="color"
                    value={regColor}
                    onChange={(e) => setRegColor(e.target.value)}
                  />
                </div>
              </label>
            </div>

            {errorMsg && <p className="pin-error-msg">{errorMsg}</p>}

            <button type="submit" className="biz-submit-btn">
              <PlusCircle size={16} /> Crear Pollería y Abrir Estación
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
