import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  MessageCircle,
  Plus,
  QrCode,
  ShieldCheck,
  Store,
  Upload,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CategoryId,
  DEFAULT_CATEGORIES,
  EXTRA_OPTIONS,
  formatBs,
  ProductItem,
  TenantConfig,
} from '../data/menuData';
import {
  buildTenantUrl,
  buildWhatsAppUrl,
  compressImageFileToDataUrl,
  getEffectivePaymentQrUrl,
  getModalityLabel,
  getPaymentLabel,
  OrderRecord,
  OrderStatus,
  sanitizeText,
} from '../utils/tenantStore';

type MasterTab = 'kds' | 'menu' | 'qr';

interface MasterDashboardViewProps {
  tenants: TenantConfig[];
  activeTenant: TenantConfig;
  products: ProductItem[];
  orders: OrderRecord[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSwitchTenant: (slug: string) => void;
  onCreateTenant: (input: {
    name: string;
    primaryColor: string;
    whatsappLocal: string;
  }) => void;
  onUpdateTenant: (next: TenantConfig) => void;
  onUpdateProducts: (next: ProductItem[]) => void;
  onAdvanceStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onSimulateTableScan: (tableNum: number | null) => void;
  onBackToMenu: () => void;
  onNotify: (msg: string) => void;
}

export function MasterDashboardView({
  tenants,
  activeTenant,
  products,
  orders,
  soundEnabled,
  onToggleSound,
  onSwitchTenant,
  onCreateTenant,
  onUpdateTenant,
  onUpdateProducts,
  onAdvanceStatus,
  onSimulateTableScan,
  onBackToMenu,
  onNotify,
}: MasterDashboardViewProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('krokante_master_unlocked_v2') === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<MasterTab>('kds');
  const [showDelivered, setShowDelivered] = useState(false);

  // Modal comprobante QR
  const [receiptPreview, setReceiptPreview] = useState<{
    folio: string;
    url: string;
    customerName: string;
    totalBs: number;
  } | null>(null);

  // Modal nuevo negocio (Multi-Tenant SaaS)
  const [showNewTenantForm, setShowNewTenantForm] = useState(false);
  const [newTenantName, setNewTenantName] = useState('');
  const [newTenantColor, setNewTenantColor] = useState('#15803d');
  const [newTenantWa, setNewTenantWa] = useState('76264631');

  // Formulario nuevo producto
  const [showNewProductForm, setShowNewProductForm] = useState(false);
  const [npTitle, setNpTitle] = useState('');
  const [npSubtitle, setNpSubtitle] = useState('');
  const [npPrice, setNpPrice] = useState('45');
  const [npPortions, setNpPortions] = useState('1 pers.');
  const [npPrepTime, setNpPrepTime] = useState('12 min');
  const [npCategory, setNpCategory] = useState<CategoryId>('buckets');
  const [npImage, setNpImage] = useState('/images/combo-bucket.jpg');

  // QR de mesas y QR general
  const [selectedQrTable, setSelectedQrTable] = useState<number>(1);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [storePaymentQrUrl, setStorePaymentQrUrl] = useState<string>('');

  // Drafts de configuración local
  const [nameDraft, setNameDraft] = useState(activeTenant.name);
  const [waDraft, setWaDraft] = useState(activeTenant.whatsappLocal);
  const [bankDraft, setBankDraft] = useState(activeTenant.paymentBankLabel);
  const [promoTitleDraft, setPromoTitleDraft] = useState(activeTenant.promo.title);
  const [promoSubDraft, setPromoSubDraft] = useState(activeTenant.promo.subtitle);
  const [promoPctDraft, setPromoPctDraft] = useState(
    String(activeTenant.promo.discountPct)
  );

  useEffect(() => {
    setNameDraft(activeTenant.name);
    setWaDraft(activeTenant.whatsappLocal);
    setBankDraft(activeTenant.paymentBankLabel);
    setPromoTitleDraft(activeTenant.promo.title);
    setPromoSubDraft(activeTenant.promo.subtitle);
    setPromoPctDraft(String(activeTenant.promo.discountPct));
    getEffectivePaymentQrUrl(activeTenant).then(setStorePaymentQrUrl).catch(() => {});
  }, [activeTenant]);

  const targetMenuUrl = useMemo(() => {
    return buildTenantUrl(
      activeTenant.slug,
      selectedQrTable === 0 ? null : selectedQrTable
    );
  }, [activeTenant.slug, selectedQrTable]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(targetMenuUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#1B1715', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [targetMenuUrl]);

  const handleUnlock = (pin: string) => {
    if (pin === activeTenant.masterPin) {
      setUnlocked(true);
      setPinError('');
      try {
        sessionStorage.setItem('krokante_master_unlocked_v2', '1');
      } catch {}
    } else {
      setPinError('PIN incorrecto. Usa 1234 para ingresar a la Cuenta Maestra.');
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setPinInput('');
    try {
      sessionStorage.removeItem('krokante_master_unlocked_v2');
    } catch {}
  };

  const columns = useMemo(() => {
    return {
      nuevo: orders.filter((o) => o.status === 'nuevo'),
      preparando: orders.filter((o) => o.status === 'preparando'),
      listo: orders.filter((o) => o.status === 'listo'),
      entregado: orders.filter((o) => o.status === 'entregado'),
    };
  }, [orders]);

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelado');
    const totalSales = valid.reduce((sum, o) => sum + o.totalBs, 0);
    return {
      totalSales,
      count: valid.length,
      avg: valid.length > 0 ? totalSales / valid.length : 0,
      activeCount:
        columns.nuevo.length + columns.preparando.length + columns.listo.length,
    };
  }, [columns, orders]);

  const elapsedLabel = (ts: number) => {
    const mins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
    return `${mins} min`;
  };

  const handleUploadProductPhoto = async (productId: string, file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 480, 0.82);
      onUpdateProducts(
        products.map((p) => (p.id === productId ? { ...p, image: dataUrl } : p))
      );
      onNotify('Foto del plato actualizada');
    } catch {
      onNotify('No se pudo cargar esa imagen');
    }
  };

  const handleUploadLogo = async (file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 200, 0.85);
      onUpdateTenant({ ...activeTenant, logoUrl: dataUrl });
      onNotify('Logo del negocio actualizado');
    } catch {
      onNotify('Formato de logo no válido');
    }
  };

  const handleUploadPaymentQr = async (file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 420, 0.88);
      onUpdateTenant({ ...activeTenant, paymentQrUrl: dataUrl });
      onNotify('QR de cobro actualizado');
    } catch {
      onNotify('No se pudo cargar el QR');
    }
  };

  // Descargar cartel PNG listo para imprimir (QR + nombre del local + mesa)
  const handleDownloadPrintableQrPoster = () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FAF4EC';
    ctx.fillRect(0, 0, 720, 960);

    // Header band
    ctx.fillStyle = activeTenant.primaryColor;
    ctx.fillRect(0, 0, 720, 175);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(activeTenant.name.toUpperCase(), 360, 92);

    ctx.font = '26px Arial, sans-serif';
    ctx.fillText(
      selectedQrTable === 0
        ? 'MENÚ DIGITAL & PEDIDOS ONLINE'
        : `MESA #${selectedQrTable} • PIDE DESDE TU CELULAR`,
      360,
      142
    );

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(130, 230, 460, 460);
      ctx.drawImage(img, 160, 260, 400, 400);

      ctx.fillStyle = '#1B1715';
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.fillText('Escanea el código QR', 360, 755);

      ctx.fillStyle = '#4A423D';
      ctx.font = '22px Arial, sans-serif';
      ctx.fillText('Elige tus presas, salsas y paga por QR o efectivo.', 360, 800);

      ctx.fillStyle = activeTenant.primaryColor;
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText(`WhatsApp: +${activeTenant.countryPrefix} ${activeTenant.whatsappLocal}`, 360, 865);

      const link = document.createElement('a');
      link.download = `${activeTenant.slug}-qr-${
        selectedQrTable === 0 ? 'bio-general' : `mesa-${selectedQrTable}`
      }.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      onNotify('Cartel QR listo para imprimir descargado');
    };
    img.src = qrDataUrl;
  };

  if (!unlocked) {
    return (
      <section className="master-gate-card" aria-label="Acceso Cuenta Maestra">
        <div className="master-gate-icon">
          <ChefHat size={32} />
        </div>
        <span className="eyebrow-tag">PLATAFORMA SAAS MULTI-NEGOCIO</span>
        <h2 className="master-gate-title">Cuenta Maestra — Comandas en Vivo</h2>
        <p className="master-gate-desc">
          Gestiona <strong>{activeTenant.name}</strong> y cambia entre múltiples
          pollerías desde un solo panel: Monitor de Cocina en 3 columnas, Editor de
          Menú/Promos y Generador de QR por mesa.
        </p>

        <form
          className="master-pin-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleUnlock(pinInput);
          }}
        >
          <input
            type="password"
            inputMode="numeric"
            className="form-text-input is-centered"
            placeholder="PIN Maestro (1234)"
            maxLength={8}
            value={pinInput}
            onChange={(e) => setPinInput(sanitizeText(e.target.value, 8))}
          />
          {pinError && <p className="pin-error-msg">{pinError}</p>}
          <div className="master-gate-actions">
            <button type="submit" className="checkout-primary-btn">
              <Lock size={16} /> Entrar a Cuenta Maestra
            </button>
            <button
              type="button"
              className="secondary-warm-btn"
              onClick={() => handleUnlock(activeTenant.masterPin)}
            >
              <ShieldCheck size={16} /> Acceso Rápido Demo (PIN 1234)
            </button>
          </div>
        </form>
      </section>
    );
  }

  const renderTicketCard = (order: OrderRecord) => (
    <article
      key={order.id}
      className={`kds-ticket-card status-${order.status}`}
    >
      <div className="kds-ticket-head">
        <div>
          <span className="kds-folio">#{order.folio}</span>
          <span className="kds-modality-badge">{getModalityLabel(order)}</span>
        </div>
        <span className="kds-timer">
          <Clock size={12} /> {elapsedLabel(order.createdAt)}
        </span>
      </div>

      <div className="kds-customer-box">
        <div className="kds-modality-row">
          <strong>{order.customerName}</strong>
          <span className="kds-pay-tag">{getPaymentLabel(order.paymentMethod)}</span>
        </div>
        {order.customerPhone && (
          <p className="kds-submeta">Cel: {order.customerPhone}</p>
        )}
        {order.modality === 'delivery' && order.deliveryAddress && (
          <p className="kds-submeta">📍 {order.deliveryAddress}</p>
        )}
        {order.deliveryCoords && (
          <a
            href={`https://maps.google.com/?q=${order.deliveryCoords.lat},${order.deliveryCoords.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="kds-map-link"
          >
            Ver pin GPS en Google Maps ↗
          </a>
        )}
      </div>

      <div className="kds-items-list">
        {order.items.map((item) => (
          <div key={item.lineId} className="kds-item-row">
            <div className="kds-item-main">
              <span className="kds-qty-pill">{item.qty}x</span>
              <span className="kds-item-title">{item.title}</span>
              <span className="kds-item-price">
                {formatBs(item.unitPriceBs * item.qty)}
              </span>
            </div>
            <div className="kds-item-specs">
              {item.customization.cut && <span>• Presa: {item.customization.cut}</span>}
              {item.customization.preparation && (
                <span>• Sabor: {item.customization.preparation}</span>
              )}
              {item.customization.side && (
                <span>• Guarnición: {item.customization.side}</span>
              )}
              {item.customization.sauces.length > 0 && (
                <span>• Salsas: {item.customization.sauces.join(', ')}</span>
              )}
              {item.customization.extraIds.length > 0 && (
                <span>
                  • Extras:{' '}
                  {item.customization.extraIds
                    .map((id) => EXTRA_OPTIONS.find((e) => e.id === id)?.label)
                    .filter(Boolean)
                    .join(', ')}
                </span>
              )}
              {item.customization.note && (
                <span className="kds-kitchen-note">
                  Nota: {item.customization.note}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {order.generalNote && (
        <p className="kds-general-note">📝 {order.generalNote}</p>
      )}

      {order.paymentReceiptUrl && (
        <button
          type="button"
          className="kds-receipt-btn"
          onClick={() =>
            setReceiptPreview({
              folio: order.folio,
              url: order.paymentReceiptUrl!,
              customerName: order.customerName,
              totalBs: order.totalBs,
            })
          }
        >
          <Eye size={14} /> Ver Comprobante QR adjunto
        </button>
      )}

      <div className="kds-ticket-foot">
        <div className="kds-total-row">
          <span>Total</span>
          <strong>{formatBs(order.totalBs)}</strong>
        </div>

        <div className="kds-actions-row">
          {order.status === 'nuevo' && (
            <button
              type="button"
              className="kds-action-btn is-cook"
              onClick={() => onAdvanceStatus(order.id, 'preparando')}
            >
              <ChefHat size={14} /> En cocina
            </button>
          )}
          {order.status === 'preparando' && (
            <button
              type="button"
              className="kds-action-btn is-ready"
              onClick={() => onAdvanceStatus(order.id, 'listo')}
            >
              <BellRing size={14} /> Marcar Listo
            </button>
          )}
          {order.status === 'listo' && (
            <button
              type="button"
              className="kds-action-btn is-done"
              onClick={() => onAdvanceStatus(order.id, 'entregado')}
            >
              <CheckCircle2 size={14} /> Entregado
            </button>
          )}

          <a
            href={buildWhatsAppUrl(order, activeTenant)}
            target="_blank"
            rel="noopener noreferrer"
            className="kds-wa-link"
            title="Abrir ticket en WhatsApp"
          >
            <MessageCircle size={14} />
          </a>
        </div>
      </div>
    </article>
  );

  return (
    <section className="master-dashboard" aria-label="Panel Cuenta Maestra">
      {/* Cabecera SaaS Multi-Tenant */}
      <div className="master-top-banner">
        <div className="master-top-info">
          <div className="master-live-pill">
            <span className="live-pulse-dot" />
            <span>KDS EN TIEMPO REAL • MULTI-TENANT</span>
          </div>
          <h2 className="master-heading">
            Cuenta Maestra — {activeTenant.name}
          </h2>
          <p className="master-subheading">
            URL pública: <strong>/?negocio={activeTenant.slug}</strong> • WhatsApp:{' '}
            <strong>
              +{activeTenant.countryPrefix} {activeTenant.whatsappLocal}
            </strong>{' '}
            • Ventas: <strong>{formatBs(stats.totalSales)}</strong>
          </p>
        </div>

        <div className="master-top-controls">
          <select
            aria-label="Cambiar de negocio (Tenant)"
            className="tenant-switcher-select"
            value={activeTenant.slug}
            onChange={(e) => onSwitchTenant(e.target.value)}
          >
            {tenants.map((t) => (
              <option key={t.slug} value={t.slug}>
                Local: {t.name} ({t.slug})
              </option>
            ))}
          </select>

          <button
            type="button"
            className="master-tool-btn"
            onClick={() => setShowNewTenantForm((v) => !v)}
          >
            <Plus size={15} /> Nuevo Local
          </button>

          <button
            type="button"
            className={`master-tool-btn ${soundEnabled ? 'is-active' : ''}`}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{soundEnabled ? 'Alerta ON' : 'Silencio'}</span>
          </button>

          <button
            type="button"
            className="master-tool-btn"
            onClick={onBackToMenu}
          >
            <Store size={15} /> Ver Menú
          </button>

          <button type="button" className="master-tool-btn" onClick={handleLock}>
            <Lock size={14} /> Salir
          </button>
        </div>
      </div>

      {/* Creador rápido de nuevo negocio (Multi-tenant demo) */}
      {showNewTenantForm && (
        <form
          className="new-tenant-strip"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTenantName.trim()) return;
            onCreateTenant({
              name: newTenantName.trim(),
              primaryColor: newTenantColor,
              whatsappLocal: newTenantWa,
            });
            setNewTenantName('');
            setShowNewTenantForm(false);
          }}
        >
          <input
            type="text"
            className="form-text-input"
            placeholder="Nombre de la nueva pollería (ej. Pollería El Rey)"
            value={newTenantName}
            onChange={(e) => setNewTenantName(e.target.value)}
            required
          />
          <input
            type="tel"
            className="form-text-input"
            placeholder="WhatsApp (ej. 76264631)"
            value={newTenantWa}
            onChange={(e) => setNewTenantWa(e.target.value.replace(/\D/g, ''))}
            style={{ maxWidth: 180 }}
          />
          <label className="color-picker-inline">
            <span>Color:</span>
            <input
              type="color"
              value={newTenantColor}
              onChange={(e) => setNewTenantColor(e.target.value)}
            />
          </label>
          <button type="submit" className="checkout-primary-btn is-inline">
            Crear Pollería
          </button>
        </form>
      )}

      {/* 3 Pestañas Esenciales */}
      <div className="master-tabs-row" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'kds'}
          className={`master-tab-pill ${activeTab === 'kds' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('kds')}
        >
          <ChefHat size={16} />
          <span>1. Monitor de Comandas ({stats.activeCount})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'menu'}
          className={`master-tab-pill ${activeTab === 'menu' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('menu')}
        >
          <UtensilsCrossed size={16} />
          <span>2. Editor de Menú y Promos</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'qr'}
          className={`master-tab-pill ${activeTab === 'qr' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('qr')}
        >
          <QrCode size={16} />
          <span>3. Generador de QR</span>
        </button>
      </div>

      {/* =====================================================================
          PESTAÑA 1: MONITOR DE COMANDAS KDS EN 3 COLUMNAS (Nuevo -> En cocina -> Listo)
         ===================================================================== */}
      {activeTab === 'kds' && (
        <div className="kds-section">
          <div className="kds-kanban-grid">
            {/* Columna 1: Nuevo */}
            <div className="kds-column col-nuevo">
              <div className="kds-col-header">
                <h3>Nuevo</h3>
                <span className="kds-col-count">{columns.nuevo.length}</span>
              </div>
              <div className="kds-col-body">
                {columns.nuevo.length === 0 ? (
                  <p className="kds-col-empty">Sin comandas nuevas</p>
                ) : (
                  columns.nuevo.map(renderTicketCard)
                )}
              </div>
            </div>

            {/* Columna 2: En cocina */}
            <div className="kds-column col-preparando">
              <div className="kds-col-header">
                <h3>En cocina</h3>
                <span className="kds-col-count">{columns.preparando.length}</span>
              </div>
              <div className="kds-col-body">
                {columns.preparando.length === 0 ? (
                  <p className="kds-col-empty">Nada en preparación</p>
                ) : (
                  columns.preparando.map(renderTicketCard)
                )}
              </div>
            </div>

            {/* Columna 3: Listo */}
            <div className="kds-column col-listo">
              <div className="kds-col-header">
                <h3>Listo</h3>
                <span className="kds-col-count">{columns.listo.length}</span>
              </div>
              <div className="kds-col-body">
                {columns.listo.length === 0 ? (
                  <p className="kds-col-empty">Sin pedidos listos</p>
                ) : (
                  columns.listo.map(renderTicketCard)
                )}
              </div>
            </div>
          </div>

          {columns.entregado.length > 0 && (
            <div className="kds-history-wrap">
              <button
                type="button"
                className="secondary-warm-btn"
                onClick={() => setShowDelivered((v) => !v)}
              >
                {showDelivered ? 'Ocultar' : 'Ver'} pedidos entregados (
                {columns.entregado.length})
              </button>
              {showDelivered && (
                <div className="kds-tickets-grid" style={{ marginTop: 12 }}>
                  {columns.entregado.map(renderTicketCard)}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2: EDITOR DE MENÚ, PROMOS Y CONFIGURACIÓN DEL LOCAL
         ===================================================================== */}
      {activeTab === 'menu' && (
        <div className="editor-stack">
          {/* KPI rápidos de caja */}
          <div className="kpi-cards-grid">
            <div className="kpi-stat-card">
              <span>Ventas del día</span>
              <strong>{formatBs(stats.totalSales)}</strong>
              <small>{stats.count} pedidos registrados</small>
            </div>
            <div className="kpi-stat-card">
              <span>Ticket promedio</span>
              <strong>{formatBs(stats.avg)}</strong>
              <small>En Bolivianos (Bs.)</small>
            </div>
            <div className="kpi-stat-card">
              <span>Estado del local</span>
              <strong style={{ color: activeTenant.isOpen ? '#15803d' : '#b91c1c' }}>
                {activeTenant.isOpen ? 'ABIERTO' : 'CERRADO'}
              </strong>
              <button
                type="button"
                className={`stock-pill-btn ${activeTenant.isOpen ? '' : 'is-soldout'}`}
                onClick={() => {
                  onUpdateTenant({ ...activeTenant, isOpen: !activeTenant.isOpen });
                  onNotify(
                    !activeTenant.isOpen
                      ? 'Local abierto para recibir pedidos'
                      : 'Local marcado como cerrado'
                  );
                }}
              >
                Cambiar a {activeTenant.isOpen ? 'Cerrado' : 'Abierto'}
              </button>
            </div>
          </div>

          {/* Branding del Local + QR de Cobro + Promo Banner */}
          <div className="editor-panels-2">
            <form
              className="whatsapp-config-card"
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateTenant({
                  ...activeTenant,
                  name: sanitizeText(nameDraft, 32) || activeTenant.name,
                  whatsappLocal: waDraft.replace(/\D/g, '') || '76264631',
                  paymentBankLabel: sanitizeText(bankDraft, 70),
                });
                onNotify('Configuración del local guardada');
              }}
            >
              <span className="eyebrow-tag">CONFIGURACIÓN MULTI-TENANT</span>
              <h3 className="sheet-title">Identidad del Local y Cobro QR</h3>

              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Nombre del negocio</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                  />
                </label>
                <label className="form-field-label">
                  <span>WhatsApp pedidos (+591)</span>
                  <input
                    type="tel"
                    className="form-text-input"
                    value={waDraft}
                    onChange={(e) => setWaDraft(e.target.value.replace(/\D/g, ''))}
                  />
                </label>
              </div>

              <label className="form-field-label">
                <span>Color primario de marca (CSS en vivo)</span>
                <div className="color-picker-row">
                  {['#d62027', '#c2410c', '#b45309', '#15803d', '#1d4ed8'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`color-swatch ${
                        activeTenant.primaryColor.toLowerCase() === hex
                          ? 'is-selected'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Elegir color ${hex}`}
                      onClick={() => onUpdateTenant({ ...activeTenant, primaryColor: hex })}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Color personalizado"
                    value={activeTenant.primaryColor}
                    onChange={(e) =>
                      onUpdateTenant({ ...activeTenant, primaryColor: e.target.value })
                    }
                  />
                </div>
              </label>

              <label className="form-field-label">
                <span>Etiqueta de cuenta / banco para QR</span>
                <input
                  type="text"
                  className="form-text-input"
                  value={bankDraft}
                  onChange={(e) => setBankDraft(e.target.value)}
                />
              </label>

              <div className="upload-buttons-row">
                <label className="upload-chip-btn">
                  <Upload size={14} />
                  <span>Subir Logo</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadLogo(f);
                    }}
                  />
                </label>

                <label className="upload-chip-btn">
                  <QrCode size={14} />
                  <span>Subir QR de Cobro</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPaymentQr(f);
                    }}
                  />
                </label>
              </div>

              {storePaymentQrUrl && (
                <div className="qr-mini-preview-bar">
                  <img src={storePaymentQrUrl} alt="QR de cobro actual" width={48} height={48} />
                  <span>QR Simple activo que verá el cliente al pagar.</span>
                </div>
              )}

              <button type="submit" className="checkout-primary-btn">
                Guardar Datos del Local
              </button>
            </form>

            {/* Editor del Banner de Descuento (ej. 30% DCTO) */}
            <form
              className="whatsapp-config-card"
              onSubmit={(e) => {
                e.preventDefault();
                const pct = Math.min(80, Math.max(0, Number(promoPctDraft) || 0));
                onUpdateTenant({
                  ...activeTenant,
                  promo: {
                    ...activeTenant.promo,
                    title: sanitizeText(promoTitleDraft, 38),
                    subtitle: sanitizeText(promoSubDraft, 48),
                    discountPct: pct,
                  },
                });
                onNotify(`Banner promocional actualizado (${pct}% DCTO)`);
              }}
            >
              <div className="sheet-header" style={{ marginBottom: 4 }}>
                <div>
                  <span className="eyebrow-tag">PROMOCIONES EN VIVO</span>
                  <h3 className="sheet-title">Banner de Descuento</h3>
                </div>
                <button
                  type="button"
                  className={`stock-pill-btn ${
                    activeTenant.promo.enabled ? '' : 'is-soldout'
                  }`}
                  onClick={() =>
                    onUpdateTenant({
                      ...activeTenant,
                      promo: {
                        ...activeTenant.promo,
                        enabled: !activeTenant.promo.enabled,
                      },
                    })
                  }
                >
                  {activeTenant.promo.enabled ? 'Activo' : 'Oculto'}
                </button>
              </div>

              <label className="form-field-label">
                <span>Título del banner</span>
                <input
                  type="text"
                  className="form-text-input"
                  value={promoTitleDraft}
                  onChange={(e) => setPromoTitleDraft(e.target.value)}
                />
              </label>

              <label className="form-field-label">
                <span>Subtítulo</span>
                <input
                  type="text"
                  className="form-text-input"
                  value={promoSubDraft}
                  onChange={(e) => setPromoSubDraft(e.target.value)}
                />
              </label>

              <label className="form-field-label">
                <span>Porcentaje de descuento (%) aplicado en el carrito</span>
                <input
                  type="number"
                  min={0}
                  max={80}
                  className="form-text-input"
                  value={promoPctDraft}
                  onChange={(e) => setPromoPctDraft(e.target.value)}
                />
              </label>

              <button type="submit" className="checkout-primary-btn">
                Actualizar Banner y Descuento
              </button>
            </form>
          </div>

          {/* Catálogo de Productos + Agregar Plato */}
          <div className="section-header">
            <h3 className="section-title">Platos y Disponibilidad ({products.length})</h3>
            <button
              type="button"
              className="secondary-warm-btn"
              onClick={() => setShowNewProductForm((v) => !v)}
            >
              <Plus size={15} /> {showNewProductForm ? 'Cancelar' : 'Agregar Plato'}
            </button>
          </div>

          {showNewProductForm && (
            <form
              className="whatsapp-config-card"
              onSubmit={(e) => {
                e.preventDefault();
                if (!npTitle.trim()) return;
                const created: ProductItem = {
                  id: `prod-${Date.now()}`,
                  title: sanitizeText(npTitle.trim(), 40),
                  subtitle: sanitizeText(npSubtitle.trim(), 60) || 'Recién preparado',
                  priceBs: Math.max(1, Number(npPrice) || 25),
                  portions: sanitizeText(npPortions.trim(), 16) || '1 pers.',
                  prepTime: sanitizeText(npPrepTime.trim(), 16) || '10 min',
                  category: npCategory,
                  image: npImage,
                  badge: { text: 'NUEVO', tone: 'amber' },
                  allowCustomization: true,
                  available: true,
                  hidden: false,
                };
                onUpdateProducts([created, ...products]);
                setNpTitle('');
                setNpSubtitle('');
                setShowNewProductForm(false);
                onNotify(`Plato "${created.title}" publicado en el menú`);
              }}
            >
              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Nombre del plato *</span>
                  <input
                    type="text"
                    className="form-text-input"
                    placeholder="Ej. Medio Pollo Económico"
                    value={npTitle}
                    onChange={(e) => setNpTitle(e.target.value)}
                    required
                  />
                </label>
                <label className="form-field-label">
                  <span>Precio (Bs.) *</span>
                  <input
                    type="number"
                    min={1}
                    className="form-text-input"
                    value={npPrice}
                    onChange={(e) => setNpPrice(e.target.value)}
                    required
                  />
                </label>
              </div>
              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Descripción corta</span>
                  <input
                    type="text"
                    className="form-text-input"
                    placeholder="4 presas + papas + arroz + llajua"
                    value={npSubtitle}
                    onChange={(e) => setNpSubtitle(e.target.value)}
                  />
                </label>
                <label className="form-field-label">
                  <span>Categoría</span>
                  <select
                    className="form-text-input"
                    value={npCategory}
                    onChange={(e) => setNpCategory(e.target.value as CategoryId)}
                  >
                    {DEFAULT_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Porciones</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={npPortions}
                    onChange={(e) => setNpPortions(e.target.value)}
                  />
                </label>
                <label className="form-field-label">
                  <span>Tiempo estimado</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={npPrepTime}
                    onChange={(e) => setNpPrepTime(e.target.value)}
                  />
                </label>
              </div>
              <div className="upload-buttons-row">
                <label className="upload-chip-btn">
                  <ImagePlus size={14} />
                  <span>Subir Foto del Plato</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const url = await compressImageFileToDataUrl(f, 480, 0.82);
                        setNpImage(url);
                      }
                    }}
                  />
                </label>
                <button type="submit" className="checkout-primary-btn is-inline">
                  Publicar en el Menú
                </button>
              </div>
            </form>
          )}

          <div className="menu-admin-grid">
            {products.map((dish) => {
              const available = dish.available !== false;
              const hidden = Boolean(dish.hidden);

              return (
                <div
                  key={dish.id}
                  className={`menu-admin-card ${hidden ? 'is-dimmed' : ''}`}
                >
                  <div className="admin-dish-thumb">
                    <img src={dish.image} alt={dish.title} width={68} height={68} />
                    <label className="admin-photo-overlay" title="Cambiar foto">
                      <ImagePlus size={13} />
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadProductPhoto(dish.id, f);
                        }}
                      />
                    </label>
                  </div>

                  <div className="menu-admin-info">
                    <h4>{dish.title}</h4>
                    <p>
                      {dish.portions} • {dish.prepTime}
                    </p>
                    <div className="menu-admin-controls">
                      <div className="price-adjuster">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() =>
                            onUpdateProducts(
                              products.map((p) =>
                                p.id === dish.id
                                  ? { ...p, priceBs: Math.max(5, p.priceBs - 2) }
                                  : p
                              )
                            )
                          }
                        >
                          −
                        </button>
                        <strong>{formatBs(dish.priceBs)}</strong>
                        <button
                          type="button"
                          className="qty-btn is-plus"
                          onClick={() =>
                            onUpdateProducts(
                              products.map((p) =>
                                p.id === dish.id
                                  ? { ...p, priceBs: p.priceBs + 2 }
                                  : p
                              )
                            )
                          }
                        >
                          +
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: 5 }}>
                        <button
                          type="button"
                          className={`stock-pill-btn ${available ? '' : 'is-soldout'}`}
                          onClick={() =>
                            onUpdateProducts(
                              products.map((p) =>
                                p.id === dish.id ? { ...p, available: !available } : p
                              )
                            )
                          }
                        >
                          {available ? 'Disponible' : 'Agotado'}
                        </button>
                        <button
                          type="button"
                          className="icon-tiny-btn"
                          title={hidden ? 'Mostrar en menú' : 'Ocultar en menú'}
                          onClick={() =>
                            onUpdateProducts(
                              products.map((p) =>
                                p.id === dish.id ? { ...p, hidden: !hidden } : p
                              )
                            )
                          }
                        >
                          {hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 3: GENERADOR DE QR POR MESA + ENLACE BIO TIKTOK / WHATSAPP
         ===================================================================== */}
      {activeTab === 'qr' && (
        <div className="qr-studio-grid">
          <div className="qr-controls-card">
            <span className="eyebrow-tag">LISTO PARA IMPRIMIR</span>
            <h3 className="sheet-title">Generador de QR por Mesa y Bio</h3>
            <p className="customizer-desc">
              Cada código QR apunta directo al menú de{' '}
              <strong>{activeTenant.name}</strong> y autocompleta el número de mesa en
              el pedido. Usa el <strong>QR General</strong> para tu biografía de
              TikTok, Instagram o WhatsApp.
            </p>

            <div className="qr-table-buttons">
              <button
                type="button"
                className={`choice-chip ${selectedQrTable === 0 ? 'is-selected' : ''}`}
                onClick={() => setSelectedQrTable(0)}
              >
                QR General (TikTok / WhatsApp)
              </button>
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`choice-chip ${selectedQrTable === num ? 'is-selected' : ''}`}
                  onClick={() => setSelectedQrTable(num)}
                >
                  Mesa #{num}
                </button>
              ))}
            </div>

            <div className="qr-link-copy-box">
              <span className="qr-url-caption">{targetMenuUrl}</span>
              <button
                type="button"
                className="secondary-warm-btn"
                onClick={() => {
                  navigator.clipboard?.writeText(targetMenuUrl);
                  onNotify('Enlace del Menú QR copiado');
                }}
              >
                <Copy size={14} /> Copiar enlace
              </button>
            </div>
          </div>

          <div className="qr-preview-card">
            <span className="eyebrow-tag">{activeTenant.name}</span>
            <h4 className="qr-tent-title">
              {selectedQrTable === 0
                ? 'Menú Digital — Bio & Delivery'
                : `Escanea y Pide • MESA #${selectedQrTable}`}
            </h4>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`Código QR para ${
                  selectedQrTable === 0 ? 'Bio General' : `Mesa ${selectedQrTable}`
                }`}
                className="qr-code-image"
                width={220}
                height={220}
              />
            )}
            <div className="qr-preview-actions">
              <button
                type="button"
                className="checkout-primary-btn is-inline"
                onClick={handleDownloadPrintableQrPoster}
              >
                <Download size={15} /> Descargar Cartel PNG
              </button>
              <button
                type="button"
                className="secondary-warm-btn"
                onClick={() =>
                  onSimulateTableScan(selectedQrTable === 0 ? null : selectedQrTable)
                }
              >
                <ExternalLink size={15} /> Probar Vista
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INSPECCIONAR COMPROBANTE QR */}
      {receiptPreview && (
        <div className="modal-backdrop" onClick={() => setReceiptPreview(null)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Comprobante pedido #${receiptPreview.folio}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <div>
                <span className="eyebrow-tag">VERIFICACIÓN DE PAGO QR</span>
                <h3 className="sheet-title">
                  Comprobante #{receiptPreview.folio} — {formatBs(receiptPreview.totalBs)}
                </h3>
              </div>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setReceiptPreview(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="customizer-desc" style={{ marginBottom: 10 }}>
              Cliente: <strong>{receiptPreview.customerName}</strong>
            </p>
            <img
              src={receiptPreview.url}
              alt="Comprobante de transferencia QR"
              className="receipt-full-preview"
            />
          </div>
        </div>
      )}
    </section>
  );
}
