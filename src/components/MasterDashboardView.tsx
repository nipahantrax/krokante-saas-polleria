import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Ban,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  ImagePlus,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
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
  buildGoogleMapsLink,
  buildTenantUrl,
  buildWhatsAppUrl,
  compressImageFileToDataUrl,
  exportOrdersCsv,
  getEffectivePaymentQrUrl,
  getModalityLabel,
  getPaymentLabel,
  isSafeHttpUrl,
  OrderModality,
  OrderRecord,
  OrderStatus,
  printThermalTicket,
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
  onDeleteTenant: (slug: string) => void;
  onUpdateTenant: (next: TenantConfig) => void;
  onUpdateProducts: (next: ProductItem[]) => void;
  onAdvanceStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onCreateDemoOrder: () => void;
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
  onDeleteTenant,
  onUpdateTenant,
  onUpdateProducts,
  onAdvanceStatus,
  onCreateDemoOrder,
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

  // Filtros KDS
  const [kdsSearch, setKdsSearch] = useState('');
  const [kdsModalityFilter, setKdsModalityFilter] = useState<OrderModality | 'todas'>('todas');
  const [showDelivered, setShowDelivered] = useState(false);

  // Modal comprobante QR
  const [receiptPreview, setReceiptPreview] = useState<{
    folio: string;
    url: string;
    customerName: string;
    totalBs: number;
  } | null>(null);

  // Nuevo negocio
  const [showNewTenantForm, setShowNewTenantForm] = useState(false);
  const [newTenantName, setNewTenantName] = useState('');
  const [newTenantColor, setNewTenantColor] = useState('#15803d');
  const [newTenantWa, setNewTenantWa] = useState('76264631');
  const [confirmDeleteTenant, setConfirmDeleteTenant] = useState(false);

  // Crear / Editar producto
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  // QR de mesas y bio
  const [selectedQrTable, setSelectedQrTable] = useState<number>(1);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [storePaymentQrUrl, setStorePaymentQrUrl] = useState<string>('');

  // Drafts de configuración local
  const [nameDraft, setNameDraft] = useState(activeTenant.name);
  const [sloganDraft, setSloganDraft] = useState(activeTenant.slogan);
  const [greetingDraft, setGreetingDraft] = useState(activeTenant.greeting);
  const [waDraft, setWaDraft] = useState(activeTenant.whatsappLocal);
  const [bankDraft, setBankDraft] = useState(activeTenant.paymentBankLabel);
  const [deliveryFeeDraft, setDeliveryFeeDraft] = useState(String(activeTenant.deliveryFeeBs));
  const [tableCountDraft, setTableCountDraft] = useState(String(activeTenant.tableCount));
  const [pinDraft, setPinDraft] = useState(activeTenant.masterPin);

  const [promoTitleDraft, setPromoTitleDraft] = useState(activeTenant.promo.title);
  const [promoSubDraft, setPromoSubDraft] = useState(activeTenant.promo.subtitle);
  const [promoPctDraft, setPromoPctDraft] = useState(String(activeTenant.promo.discountPct));
  const [promoTargetDraft, setPromoTargetDraft] = useState(activeTenant.promo.targetProductId);

  useEffect(() => {
    setNameDraft(activeTenant.name);
    setSloganDraft(activeTenant.slogan);
    setGreetingDraft(activeTenant.greeting);
    setWaDraft(activeTenant.whatsappLocal);
    setBankDraft(activeTenant.paymentBankLabel);
    setDeliveryFeeDraft(String(activeTenant.deliveryFeeBs));
    setTableCountDraft(String(activeTenant.tableCount));
    setPinDraft(activeTenant.masterPin);
    setPromoTitleDraft(activeTenant.promo.title);
    setPromoSubDraft(activeTenant.promo.subtitle);
    setPromoPctDraft(String(activeTenant.promo.discountPct));
    setPromoTargetDraft(activeTenant.promo.targetProductId);
    setConfirmDeleteTenant(false);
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
      setPinError(`PIN incorrecto. Usa ${activeTenant.masterPin} para ingresar.`);
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setPinInput('');
    try {
      sessionStorage.removeItem('krokante_master_unlocked_v2');
    } catch {}
  };

  const filteredOrders = useMemo(() => {
    const q = kdsSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const modOk = kdsModalityFilter === 'todas' || o.modality === kdsModalityFilter;
      const searchOk =
        !q ||
        o.folio.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.tableNumber ? `mesa ${o.tableNumber}`.includes(q) : false);
      return modOk && searchOk;
    });
  }, [kdsModalityFilter, kdsSearch, orders]);

  const columns = useMemo(() => {
    return {
      nuevo: filteredOrders.filter((o) => o.status === 'nuevo'),
      preparando: filteredOrders.filter((o) => o.status === 'preparando'),
      listo: filteredOrders.filter((o) => o.status === 'listo'),
      entregado: filteredOrders.filter(
        (o) => o.status === 'entregado' || o.status === 'cancelado'
      ),
    };
  }, [filteredOrders]);

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelado');
    const totalSales = valid.reduce((sum, o) => sum + o.totalBs, 0);
    const qrSales = valid
      .filter((o) => o.paymentMethod === 'qr')
      .reduce((sum, o) => sum + o.totalBs, 0);
    const activeCount = orders.filter(
      (o) => o.status === 'nuevo' || o.status === 'preparando' || o.status === 'listo'
    ).length;
    return {
      totalSales,
      qrSales,
      count: valid.length,
      avg: valid.length > 0 ? totalSales / valid.length : 0,
      activeCount,
    };
  }, [orders]);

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

  const renderPosterCanvasForTable = async (tableNum: number): Promise<string> => {
    const url = buildTenantUrl(activeTenant.slug, tableNum === 0 ? null : tableNum);
    const dataUrl = await QRCode.toDataURL(url, {
      width: 400,
      margin: 2,
      color: { dark: '#1B1715', light: '#FFFFFF' },
    });

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;

    ctx.fillStyle = '#FAF4EC';
    ctx.fillRect(0, 0, 720, 960);

    ctx.fillStyle = activeTenant.primaryColor;
    ctx.fillRect(0, 0, 720, 180);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(activeTenant.name.toUpperCase(), 360, 92);

    ctx.font = '25px Arial, sans-serif';
    ctx.fillText(
      tableNum === 0
        ? 'MENÚ DIGITAL & PEDIDOS ONLINE'
        : `MESA #${tableNum} • ESCANEA Y PIDE`,
      360,
      142
    );

    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(130, 230, 460, 460);
        ctx.drawImage(img, 160, 260, 400, 400);
        resolve();
      };
      img.src = dataUrl;
    });

    ctx.fillStyle = '#1B1715';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('Escanea el código QR', 360, 755);

    ctx.fillStyle = '#4A423D';
    ctx.font = '22px Arial, sans-serif';
    ctx.fillText('Elige tu presa, salsas y paga por QR o efectivo.', 360, 800);

    ctx.fillStyle = activeTenant.primaryColor;
    ctx.font = 'bold 21px Arial, sans-serif';
    ctx.fillText(
      `WhatsApp: +${activeTenant.countryPrefix} ${activeTenant.whatsappLocal}`,
      360,
      865
    );

    return canvas.toDataURL('image/png');
  };

  const handleDownloadPrintableQrPoster = async (tableNum = selectedQrTable) => {
    const posterUrl = await renderPosterCanvasForTable(tableNum);
    const link = document.createElement('a');
    link.download = `${activeTenant.slug}-qr-${
      tableNum === 0 ? 'bio-general' : `mesa-${tableNum}`
    }.png`;
    link.href = posterUrl;
    link.click();
    onNotify(`Cartel QR ${tableNum === 0 ? 'General' : `Mesa #${tableNum}`} descargado`);
  };

  const openCreateProductModal = () => {
    setIsCreatingProduct(true);
    setEditingProduct({
      id: `prod-${Date.now()}`,
      title: '',
      subtitle: '',
      priceBs: 45,
      portions: '1 pers.',
      prepTime: '12 min',
      category: 'buckets',
      image: '/images/combo-bucket.jpg',
      badge: { text: 'NUEVO', tone: 'amber' },
      spicy: false,
      allowCustomization: true,
      available: true,
      hidden: false,
    });
  };

  const handleSaveProductModal = () => {
    if (!editingProduct || !editingProduct.title.trim()) {
      onNotify('Escribe el nombre del plato');
      return;
    }
    const clean: ProductItem = {
      ...editingProduct,
      title: sanitizeText(editingProduct.title.trim(), 46),
      subtitle: sanitizeText(editingProduct.subtitle.trim(), 70) || 'Preparado al momento',
      priceBs: Math.max(1, Number(editingProduct.priceBs) || 1),
      portions: sanitizeText(editingProduct.portions.trim(), 18) || '1 pers.',
      prepTime: sanitizeText(editingProduct.prepTime.trim(), 16) || '10 min',
    };
    if (isCreatingProduct) {
      onUpdateProducts([clean, ...products]);
      onNotify(`Plato "${clean.title}" publicado en el menú`);
    } else {
      onUpdateProducts(products.map((p) => (p.id === clean.id ? clean : p)));
      onNotify(`Plato "${clean.title}" actualizado`);
    }
    setEditingProduct(null);
    setIsCreatingProduct(false);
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
          Menú/Promos, Arqueo CSV y Generador de QR por mesa.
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
            placeholder={`PIN Maestro (${activeTenant.masterPin})`}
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
              <ShieldCheck size={16} /> Acceso Rápido Demo (PIN {activeTenant.masterPin})
            </button>
          </div>
        </form>
      </section>
    );
  }

  const renderTicketCard = (order: OrderRecord) => {
    const mapUrl = isSafeHttpUrl(order.deliveryMapLink)
      ? order.deliveryMapLink!
      : order.deliveryCoords
      ? buildGoogleMapsLink(order.deliveryCoords.lat, order.deliveryCoords.lng)
      : '';

    return (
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
          {order.pickupTime && (
            <p className="kds-submeta">
              <strong>Recojo:</strong> {order.pickupTime}
            </p>
          )}
          {order.customerPhone && (
            <p className="kds-submeta">Cel: {order.customerPhone}</p>
          )}
          {order.deliveryAddress && (
            <p className="kds-submeta">📍 {order.deliveryAddress}</p>
          )}
          {mapUrl && (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="kds-map-link"
            >
              Abrir dirección exacta en Maps ↗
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
              <>
                <button
                  type="button"
                  className="kds-icon-btn"
                  title="Regresar a Nuevo"
                  onClick={() => onAdvanceStatus(order.id, 'nuevo')}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  className="kds-action-btn is-ready"
                  onClick={() => onAdvanceStatus(order.id, 'listo')}
                >
                  <BellRing size={14} /> Listo
                </button>
              </>
            )}
            {order.status === 'listo' && (
              <>
                <button
                  type="button"
                  className="kds-icon-btn"
                  title="Regresar a Cocina"
                  onClick={() => onAdvanceStatus(order.id, 'preparando')}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  className="kds-action-btn is-done"
                  onClick={() => onAdvanceStatus(order.id, 'entregado')}
                >
                  <CheckCircle2 size={14} /> Entregar
                </button>
              </>
            )}

            <button
              type="button"
              className="kds-icon-btn"
              title="Imprimir comanda térmica"
              onClick={() => printThermalTicket(order, activeTenant)}
            >
              <Printer size={14} />
            </button>

            <a
              href={buildWhatsAppUrl(order, activeTenant)}
              target="_blank"
              rel="noopener noreferrer"
              className="kds-wa-link"
              title="Abrir ticket en WhatsApp"
            >
              <MessageCircle size={14} />
            </a>

            {(order.status === 'nuevo' || order.status === 'preparando') && (
              <button
                type="button"
                className="kds-icon-btn is-danger"
                title="Cancelar comanda"
                onClick={() => onAdvanceStatus(order.id, 'cancelado')}
              >
                <Ban size={14} />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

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

          <button type="button" className="master-tool-btn" onClick={onBackToMenu}>
            <Store size={15} /> Ver Menú
          </button>

          <button type="button" className="master-tool-btn" onClick={handleLock}>
            <Lock size={14} /> Salir
          </button>
        </div>
      </div>

      {/* Creador rápido de nuevo negocio */}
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

      {/* PESTAÑA 1: MONITOR KDS EN 3 COLUMNAS */}
      {activeTab === 'kds' && (
        <div className="kds-section">
          <div className="kds-toolbar">
            <label className="kds-search-box">
              <Search size={15} />
              <input
                type="text"
                placeholder="Buscar folio, cliente o mesa..."
                value={kdsSearch}
                onChange={(e) => setKdsSearch(e.target.value)}
              />
            </label>

            <div className="choice-chips-wrap">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'mesa', label: 'Mesa' },
                  { id: 'llevar', label: 'Para llevar' },
                  { id: 'delivery', label: 'Delivery' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`choice-chip ${kdsModalityFilter === m.id ? 'is-selected' : ''}`}
                  onClick={() => setKdsModalityFilter(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="secondary-warm-btn"
              onClick={onCreateDemoOrder}
            >
              <BellRing size={14} /> Simular pedido
            </button>
          </div>

          <div className="kds-kanban-grid">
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
                {showDelivered ? 'Ocultar' : 'Ver'} historial entregados/cancelados (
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

      {/* PESTAÑA 2: EDITOR DE MENÚ, PROMOS Y CONFIGURACIÓN DEL LOCAL */}
      {activeTab === 'menu' && (
        <div className="editor-stack">
          {/* KPIs + Exportación CSV Arqueo de Caja */}
          <div className="kpi-cards-grid">
            <div className="kpi-stat-card">
              <span>Ventas del día</span>
              <strong>{formatBs(stats.totalSales)}</strong>
              <small>
                {stats.count} pedidos • QR: {formatBs(stats.qrSales)}
              </small>
            </div>
            <div className="kpi-stat-card">
              <span>Ticket promedio</span>
              <strong>{formatBs(stats.avg)}</strong>
              <button
                type="button"
                className="csv-export-btn"
                onClick={() => {
                  exportOrdersCsv(orders, activeTenant);
                  onNotify('Reporte CSV de caja descargado');
                }}
              >
                <FileSpreadsheet size={13} /> Exportar Arqueo CSV
              </button>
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

          <div className="editor-panels-2">
            {/* Identidad del Local, Delivery Fee, PIN y Cobro QR */}
            <form
              className="whatsapp-config-card"
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateTenant({
                  ...activeTenant,
                  name: sanitizeText(nameDraft, 32) || activeTenant.name,
                  slogan: sanitizeText(sloganDraft, 70) || activeTenant.slogan,
                  greeting: sanitizeText(greetingDraft, 50) || activeTenant.greeting,
                  whatsappLocal: waDraft.replace(/\D/g, '') || '76264631',
                  paymentBankLabel: sanitizeText(bankDraft, 70),
                  deliveryFeeBs: Math.max(0, Number(deliveryFeeDraft) || 0),
                  tableCount: Math.min(30, Math.max(1, Number(tableCountDraft) || 12)),
                  masterPin: pinDraft.replace(/\D/g, '').slice(0, 8) || '1234',
                });
                onNotify('Configuración del local guardada');
              }}
            >
              <span className="eyebrow-tag">CONFIGURACIÓN MULTI-TENANT</span>
              <h3 className="sheet-title">Identidad, Delivery y Cobro QR</h3>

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

              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Saludo superior</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={greetingDraft}
                    onChange={(e) => setGreetingDraft(e.target.value)}
                  />
                </label>
                <label className="form-field-label">
                  <span>Eslogan</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={sloganDraft}
                    onChange={(e) => setSloganDraft(e.target.value)}
                  />
                </label>
              </div>

              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Costo Delivery (Bs.)</span>
                  <input
                    type="number"
                    min={0}
                    className="form-text-input"
                    value={deliveryFeeDraft}
                    onChange={(e) => setDeliveryFeeDraft(e.target.value)}
                  />
                </label>
                <label className="form-field-label">
                  <span>N° mesas QR (1-30)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    className="form-text-input"
                    value={tableCountDraft}
                    onChange={(e) => setTableCountDraft(e.target.value)}
                  />
                </label>
              </div>

              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>PIN Cuenta Maestra</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="form-text-input"
                    value={pinDraft}
                    maxLength={8}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
                  />
                </label>
                <label className="form-field-label">
                  <span>Cuenta / banco QR</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={bankDraft}
                    onChange={(e) => setBankDraft(e.target.value)}
                  />
                </label>
              </div>

              <label className="form-field-label">
                <span>Color primario de marca (CSS en vivo)</span>
                <div className="color-picker-row">
                  {['#d62027', '#c2410c', '#b45309', '#15803d', '#1d4ed8', '#7e22ce'].map(
                    (hex) => (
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
                        onClick={() =>
                          onUpdateTenant({ ...activeTenant, primaryColor: hex })
                        }
                      />
                    )
                  )}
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
                  <span>QR Simple activo en el checkout de clientes.</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="checkout-primary-btn is-inline">
                  Guardar Datos del Local
                </button>
                {tenants.length > 1 && (
                  <button
                    type="button"
                    className="secondary-warm-btn"
                    style={{ color: '#b91c1c' }}
                    onClick={() => {
                      if (confirmDeleteTenant) {
                        onDeleteTenant(activeTenant.slug);
                        setConfirmDeleteTenant(false);
                      } else {
                        setConfirmDeleteTenant(true);
                      }
                    }}
                  >
                    <Trash2 size={14} />
                    <span>
                      {confirmDeleteTenant ? 'Confirmar eliminar' : 'Eliminar local'}
                    </span>
                  </button>
                )}
              </div>
            </form>

            {/* Editor del Banner de Descuento */}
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
                    targetProductId: promoTargetDraft,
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
                <span>Descuento (%) aplicado en el carrito</span>
                <input
                  type="number"
                  min={0}
                  max={80}
                  className="form-text-input"
                  value={promoPctDraft}
                  onChange={(e) => setPromoPctDraft(e.target.value)}
                />
              </label>

              <label className="form-field-label">
                <span>Plato que agrega el botón del banner</span>
                <select
                  className="form-text-input"
                  value={promoTargetDraft}
                  onChange={(e) => setPromoTargetDraft(e.target.value)}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({formatBs(p.priceBs)})
                    </option>
                  ))}
                </select>
              </label>

              <button type="submit" className="checkout-primary-btn">
                Actualizar Banner y Descuento
              </button>
            </form>
          </div>

          {/* Catálogo de Productos */}
          <div className="section-header">
            <h3 className="section-title">Platos y Disponibilidad ({products.length})</h3>
            <button
              type="button"
              className="secondary-warm-btn"
              onClick={openCreateProductModal}
            >
              <Plus size={15} /> Agregar Plato
            </button>
          </div>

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
                                p.id === dish.id ? { ...p, priceBs: p.priceBs + 2 } : p
                              )
                            )
                          }
                        >
                          +
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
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
                          title="Editar detalles del plato"
                          onClick={() => {
                            setIsCreatingProduct(false);
                            setEditingProduct({ ...dish });
                          }}
                        >
                          <Pencil size={13} />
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

                        <button
                          type="button"
                          className={`icon-tiny-btn ${
                            confirmDeleteProdId === dish.id ? 'is-danger-fill' : ''
                          }`}
                          title="Eliminar plato"
                          onClick={() => {
                            if (confirmDeleteProdId === dish.id) {
                              onUpdateProducts(products.filter((p) => p.id !== dish.id));
                              setConfirmDeleteProdId(null);
                              onNotify(`Plato "${dish.title}" eliminado`);
                            } else {
                              setConfirmDeleteProdId(dish.id);
                              onNotify('Pulsa de nuevo el ícono para confirmar eliminar');
                            }
                          }}
                        >
                          <Trash2 size={13} />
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

      {/* PESTAÑA 3: GENERADOR DE QR POR MESA + BIO */}
      {activeTab === 'qr' && (
        <div className="qr-studio-grid">
          <div className="qr-controls-card">
            <span className="eyebrow-tag">LISTO PARA IMPRIMIR</span>
            <h3 className="sheet-title">Generador de QR por Mesa y Bio</h3>
            <p className="customizer-desc">
              Cada código QR apunta directo al menú de <strong>{activeTenant.name}</strong>{' '}
              y autocompleta el número de mesa. Usa el <strong>QR General</strong> para
              tu biografía de TikTok, Instagram o WhatsApp.
            </p>

            <div className="qr-table-buttons">
              <button
                type="button"
                className={`choice-chip ${selectedQrTable === 0 ? 'is-selected' : ''}`}
                onClick={() => setSelectedQrTable(0)}
              >
                QR General (TikTok / WhatsApp)
              </button>
              {Array.from({ length: activeTenant.tableCount }, (_, idx) => idx + 1).map(
                (num) => (
                  <button
                    key={num}
                    type="button"
                    className={`choice-chip ${selectedQrTable === num ? 'is-selected' : ''}`}
                    onClick={() => setSelectedQrTable(num)}
                  >
                    Mesa #{num}
                  </button>
                )
              )}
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
                onClick={() => handleDownloadPrintableQrPoster(selectedQrTable)}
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

      {/* MODAL EDITAR / CREAR PLATO */}
      {editingProduct && (
        <div className="modal-backdrop" onClick={() => setEditingProduct(null)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={isCreatingProduct ? 'Nuevo plato' : 'Editar plato'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <h3 className="sheet-title">
                {isCreatingProduct ? 'Agregar Nuevo Plato' : `Editar: ${editingProduct.title}`}
              </h3>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setEditingProduct(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="checkout-form-card" style={{ marginTop: 0 }}>
              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Nombre del plato *</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={editingProduct.title}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, title: e.target.value })
                    }
                  />
                </label>
                <label className="form-field-label">
                  <span>Precio (Bs.) *</span>
                  <input
                    type="number"
                    min={1}
                    className="form-text-input"
                    value={editingProduct.priceBs}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        priceBs: Number(e.target.value) || 0,
                      })
                    }
                  />
                </label>
              </div>

              <label className="form-field-label">
                <span>Descripción corta</span>
                <input
                  type="text"
                  className="form-text-input"
                  value={editingProduct.subtitle}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, subtitle: e.target.value })
                  }
                />
              </label>

              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Porciones</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={editingProduct.portions}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, portions: e.target.value })
                    }
                  />
                </label>
                <label className="form-field-label">
                  <span>Tiempo estimado</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={editingProduct.prepTime}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, prepTime: e.target.value })
                    }
                  />
                </label>
              </div>

              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Categoría</span>
                  <select
                    className="form-text-input"
                    value={editingProduct.category}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as CategoryId,
                      })
                    }
                  >
                    {DEFAULT_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field-label">
                  <span>Etiqueta (opcional)</span>
                  <input
                    type="text"
                    className="form-text-input"
                    placeholder="MÁS VENDIDO / PROMO"
                    value={editingProduct.badge?.text ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditingProduct({
                        ...editingProduct,
                        badge: val
                          ? { text: val, tone: editingProduct.badge?.tone ?? 'crimson' }
                          : undefined,
                      });
                    }}
                  />
                </label>
              </div>

              <div className="choice-chips-wrap">
                <button
                  type="button"
                  className={`choice-chip ${editingProduct.spicy ? 'is-selected' : ''}`}
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      spicy: !editingProduct.spicy,
                    })
                  }
                >
                  Picante {editingProduct.spicy ? '✓' : ''}
                </button>
                <button
                  type="button"
                  className={`choice-chip ${
                    editingProduct.allowCustomization !== false ? 'is-selected' : ''
                  }`}
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      allowCustomization: editingProduct.allowCustomization === false,
                    })
                  }
                >
                  Permite elegir presa/extras{' '}
                  {editingProduct.allowCustomization !== false ? '✓' : ''}
                </button>
                <label className="upload-chip-btn">
                  <ImagePlus size={14} />
                  <span>Cambiar Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const url = await compressImageFileToDataUrl(f, 480, 0.82);
                        setEditingProduct({ ...editingProduct, image: url });
                      }
                    }}
                  />
                </label>
              </div>

              <button
                type="button"
                className="checkout-primary-btn"
                onClick={handleSaveProductModal}
              >
                {isCreatingProduct ? 'Publicar Plato' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL COMPROBANTE QR */}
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
