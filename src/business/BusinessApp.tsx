import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  BellRing,
  Calculator,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  ImagePlus,
  KeyRound,
  LogOut,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  Upload,
  Utensils,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  CategoryId,
  DEFAULT_CATEGORIES,
  formatBs,
  ProductItem,
  TenantConfig,
} from '../data/menuData';
import {
  AppRouteView,
  buildGoogleMapsLink,
  buildTenantUrl,
  clearBusinessSession,
  compressImageFileToDataUrl,
  createNewOrder,
  darkenHex,
  exportOrdersCsv,
  getEffectivePaymentQrUrl,
  getStatusLabel,
  hexToRgba,
  loadBusinessSession,
  loadTenantOrders,
  loadTenantProducts,
  loadTenantReservations,
  loadTenantTableCalls,
  loadTenants,
  loadTenantTables,
  navigateApp,
  OrderModality,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  playKitchenChime,
  RestaurantTable,
  sanitizeText,
  saveBusinessSession,
  saveTenant,
  saveTenantProducts,
  subscribeRealtime,
  TableReservation,
  TableServiceCall,
  toggleOrderLineCheck,
  updateOrderPaymentStatus,
  updateOrderStatus,
} from '../utils/tenantStore';
import { BusinessLoginView, StationTarget } from './BusinessLoginView';
import { CashierPosView } from './CashierPosView';
import { KitchenComandaCard } from './KitchenComandaCard';
import { WaiterFloorView } from './WaiterFloorView';

type BusinessTab = 'mesero' | 'caja' | 'kds' | 'menu' | 'qr';

interface BusinessAppProps {
  routeView: Exclude<AppRouteView, 'customer'>;
}

function mapRouteToTab(routeView: Exclude<AppRouteView, 'customer'>): BusinessTab {
  if (routeView === 'mesero') return 'mesero';
  if (routeView === 'caja') return 'caja';
  if (routeView === 'cocina') return 'kds';
  return 'menu';
}

export function BusinessApp({ routeView }: BusinessAppProps) {
  const [tenants, setTenants] = useState<TenantConfig[]>(() => loadTenants());
  const [authedSlug, setAuthedSlug] = useState<string | null>(
    () => loadBusinessSession()?.tenantSlug ?? null
  );

  const activeTenant = useMemo<TenantConfig | null>(() => {
    if (!authedSlug) return null;
    return tenants.find((t) => t.slug === authedSlug) ?? null;
  }, [authedSlug, tenants]);

  const [products, setProducts] = useState<ProductItem[]>(() =>
    authedSlug ? loadTenantProducts(authedSlug) : []
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    authedSlug ? loadTenantOrders(authedSlug) : []
  );
  const [tables, setTables] = useState<RestaurantTable[]>(() =>
    authedSlug
      ? loadTenantTables(authedSlug, activeTenant?.tableCount ?? 12)
      : []
  );
  const [reservations, setReservations] = useState<TableReservation[]>(() =>
    authedSlug ? loadTenantReservations(authedSlug) : []
  );
  const [tableCalls, setTableCalls] = useState<TableServiceCall[]>(() =>
    authedSlug ? loadTenantTableCalls(authedSlug) : []
  );

  const [activeTab, setActiveTab] = useState<BusinessTab>(() => mapRouteToTab(routeView));
  const [kdsTvFullscreen, setKdsTvFullscreen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Sincronizar pestaña cuando cambia la ruta del navegador (/caja, /cocina, /panel)
  useEffect(() => {
    setActiveTab(mapRouteToTab(routeView));
  }, [routeView]);

  // Reloj vivo cada 30s para refrescar SLA en comandas
  const [, setClockTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((n) => n + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Filtros KDS
  const [kdsSearch, setKdsSearch] = useState('');
  const [kdsModalityFilter, setKdsModalityFilter] = useState<OrderModality | 'todas'>(
    'todas'
  );
  const [showDelivered, setShowDelivered] = useState(false);

  // Modal comprobante QR
  const [receiptPreview, setReceiptPreview] = useState<{
    folio: string;
    url: string;
    customerName: string;
    totalBs: number;
  } | null>(null);

  // Crear / Editar plato
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  // QR de mesas
  const [selectedQrTable, setSelectedQrTable] = useState<number>(1);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [storePaymentQrUrl, setStorePaymentQrUrl] = useState<string>('');

  // Drafts de configuración y credenciales del negocio
  const [nameDraft, setNameDraft] = useState('');
  const [sloganDraft, setSloganDraft] = useState('');
  const [greetingDraft, setGreetingDraft] = useState('');
  const [waDraft, setWaDraft] = useState('');
  const [bankDraft, setBankDraft] = useState('');
  const [deliveryFeeDraft, setDeliveryFeeDraft] = useState('10');
  const [tableCountDraft, setTableCountDraft] = useState('12');
  const [usernameDraft, setUsernameDraft] = useState('');
  const [passwordDraft, setPasswordDraft] = useState('');

  const [promoTitleDraft, setPromoTitleDraft] = useState('');
  const [promoSubDraft, setPromoSubDraft] = useState('');
  const [promoPctDraft, setPromoPctDraft] = useState('30');
  const [promoTargetDraft, setPromoTargetDraft] = useState('');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  useEffect(() => {
    if (!authedSlug) return;
    setProducts(loadTenantProducts(authedSlug));
    setOrders(loadTenantOrders(authedSlug));
    setTables(loadTenantTables(authedSlug, activeTenant?.tableCount ?? 12));
    setReservations(loadTenantReservations(authedSlug));
    setTableCalls(loadTenantTableCalls(authedSlug));
  }, [authedSlug, activeTenant?.tableCount]);

  useEffect(() => {
    if (!activeTenant) {
      document.title = 'Acceso Estaciones — KROKANTE Cloud';
      return;
    }
    const stationLabel =
      activeTab === 'mesero'
        ? 'Mesero y Salón'
        : activeTab === 'caja'
        ? 'Caja POS'
        : activeTab === 'kds'
        ? 'Monitor Cocina KDS'
        : 'Administración';
    document.title = `${stationLabel} • ${activeTenant.name}`;
    setNameDraft(activeTenant.name);
    setSloganDraft(activeTenant.slogan);
    setGreetingDraft(activeTenant.greeting);
    setWaDraft(activeTenant.whatsappLocal);
    setBankDraft(activeTenant.paymentBankLabel);
    setDeliveryFeeDraft(String(activeTenant.deliveryFeeBs));
    setTableCountDraft(String(activeTenant.tableCount));
    setUsernameDraft(activeTenant.ownerUsername);
    setPasswordDraft(activeTenant.ownerPassword);
    setPromoTitleDraft(activeTenant.promo.title);
    setPromoSubDraft(activeTenant.promo.subtitle);
    setPromoPctDraft(String(activeTenant.promo.discountPct));
    setPromoTargetDraft(activeTenant.promo.targetProductId);
    getEffectivePaymentQrUrl(activeTenant).then(setStorePaymentQrUrl).catch(() => {});
  }, [activeTab, activeTenant]);

  // Sincronización en tiempo real entre Clientes (/), Caja (/caja), Cocina (/cocina) y Admin (/panel)
  useEffect(() => {
    if (!authedSlug) return;
    return subscribeRealtime((eventType, eventSlug) => {
      const latestTenants = loadTenants();
      setTenants(latestTenants);
      if (!eventSlug || eventSlug === authedSlug) {
        const curr = latestTenants.find((t) => t.slug === authedSlug);
        setProducts(loadTenantProducts(authedSlug));
        setOrders(loadTenantOrders(authedSlug));
        setTables(loadTenantTables(authedSlug, curr?.tableCount ?? 12));
        setReservations(loadTenantReservations(authedSlug));
        setTableCalls(loadTenantTableCalls(authedSlug));
        if (eventType === 'new_order' && soundRef.current) {
          playKitchenChime();
          notify('¡Nueva comanda en vivo recibida!');
        } else if (eventType === 'new_table_call') {
          if (soundRef.current) playKitchenChime();
          notify('🔔 ¡Cliente llamando al Mesero en Salón!');
        } else if (eventType === 'new_reservation') {
          if (soundRef.current) playKitchenChime();
          notify('¡Nueva reserva de mesa recibida en vivo!');
        } else if (eventType === 'payment_verified') {
          notify('Estado de pago actualizado desde Caja ✓');
        }
      }
    });
  }, [authedSlug]);

  const targetMenuUrl = useMemo(() => {
    if (!activeTenant) return '';
    return buildTenantUrl(
      activeTenant.slug,
      selectedQrTable === 0 ? null : selectedQrTable
    );
  }, [activeTenant, selectedQrTable]);

  useEffect(() => {
    if (!targetMenuUrl) return;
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

  const tenantThemeStyle = useMemo<CSSProperties>(() => {
    const primary = activeTenant?.primaryColor || '#d62027';
    return {
      '--brand-red': primary,
      '--brand-red-deep': darkenHex(primary, 0.16),
      '--brand-red-badge': darkenHex(primary, 0.08),
      '--brand-soft': hexToRgba(primary, 0.1),
      '--brand-ring': hexToRgba(primary, 0.18),
    } as CSSProperties;
  }, [activeTenant?.primaryColor]);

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

  // Resumen agrupado de producción en fuego/freidora (órdenes en Nuevo + En Cocina)
  const fryerProductionSummary = useMemo(() => {
    const activeKitchenOrders = orders.filter(
      (o) => o.status === 'nuevo' || o.status === 'preparando'
    );
    const byDish = new Map<string, { title: string; qty: number }>();
    let totalUnits = 0;
    let spicyUnits = 0;
    let goldenUnits = 0;

    for (const ord of activeKitchenOrders) {
      for (const item of ord.items) {
        totalUnits += item.qty;
        const prep = item.customization.preparation?.toLowerCase() ?? '';
        if (prep.includes('picante')) spicyUnits += item.qty;
        else if (prep) goldenUnits += item.qty;

        const prev = byDish.get(item.productId);
        byDish.set(item.productId, {
          title: item.title,
          qty: (prev?.qty ?? 0) + item.qty,
        });
      }
    }

    const groupedDishes = Array.from(byDish.values()).sort((a, b) => b.qty - a.qty);
    return {
      orderCount: activeKitchenOrders.length,
      totalUnits,
      spicyUnits,
      goldenUnits,
      groupedDishes,
    };
  }, [orders]);

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelado');
    const totalSales = valid.reduce((sum, o) => sum + o.totalBs, 0);
    const qrSales = valid
      .filter((o) => o.paymentMethod === 'qr')
      .reduce((sum, o) => sum + o.totalBs, 0);
    const activeCount = orders.filter(
      (o) => o.status === 'nuevo' || o.status === 'preparando' || o.status === 'listo'
    ).length;
    const pendingPaymentsCount = valid.filter(
      (o) => o.orderSource !== 'caja' && o.paymentStatus !== 'verificado'
    ).length;
    const waiterAlertsCount =
      valid.filter((o) => o.modality === 'mesa' && o.status === 'listo' && !o.tableClosed)
        .length + tableCalls.filter((c) => !c.resolved).length;
    return {
      totalSales,
      qrSales,
      count: valid.length,
      avg: valid.length > 0 ? totalSales / valid.length : 0,
      activeCount,
      pendingPaymentsCount,
      waiterAlertsCount,
    };
  }, [orders, tableCalls]);

  const switchStationTab = (tab: BusinessTab) => {
    setActiveTab(tab);
    if (tab !== 'kds' && kdsTvFullscreen) {
      setKdsTvFullscreen(false);
    }
    const targetPath =
      tab === 'mesero'
        ? '/mesero'
        : tab === 'caja'
        ? '/caja'
        : tab === 'kds'
        ? '/cocina'
        : '/panel';
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const toggleKdsTvMode = () => {
    const next = !kdsTvFullscreen;
    setKdsTvFullscreen(next);
    try {
      if (next && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // fallback CSS fullscreen
    }
  };

  // Si no ha iniciado sesión, mostrar login de negocios con selector de estación (Caja / Cocina / Admin)
  if (!activeTenant) {
    const initialStation: StationTarget =
      routeView === 'mesero'
        ? 'mesero'
        : routeView === 'caja'
        ? 'caja'
        : routeView === 'cocina'
        ? 'cocina'
        : 'panel';
    return (
      <div className="app-shell" style={tenantThemeStyle}>
        <BusinessLoginView
          initialStation={initialStation}
          onAuthenticated={(tenant, chosenStation) => {
            setTenants(loadTenants());
            setAuthedSlug(tenant.slug);
            const nextTab: BusinessTab =
              chosenStation === 'mesero'
                ? 'mesero'
                : chosenStation === 'caja'
                ? 'caja'
                : chosenStation === 'cocina'
                ? 'kds'
                : 'menu';
            switchStationTab(nextTab);
            notify(`Sesión iniciada en ${tenant.name}`);
          }}
          onGoToPublicMenu={(slug) => {
            navigateApp(slug ? `/?negocio=${encodeURIComponent(slug)}` : '/');
          }}
        />
      </div>
    );
  }

  const handleUpdateTenant = (next: TenantConfig) => {
    setTenants(saveTenant(next));
  };

  const handleUpdateProducts = (next: ProductItem[]) => {
    setProducts(next);
    saveTenantProducts(activeTenant.slug, next);
  };

  const handleAdvanceStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders(updateOrderStatus(activeTenant.slug, orderId, nextStatus));
    notify(`Comanda actualizada a: ${getStatusLabel(nextStatus)}`);
  };

  const handleToggleLineCheck = (orderId: string, lineId: string) => {
    setOrders(toggleOrderLineCheck(activeTenant.slug, orderId, lineId));
  };

  const handleVerifyOnlinePayment = (orderId: string, nextStatus: PaymentStatus) => {
    setOrders(updateOrderPaymentStatus(activeTenant.slug, orderId, nextStatus));
    notify(
      nextStatus === 'verificado'
        ? '✓ Pago verificado en Caja y actualizado en Cocina'
        : 'Pago marcado como pendiente'
    );
  };

  const handleSimulateOrder = () => {
    const sample = products.find((p) => !p.hidden) ?? products[0];
    if (!sample) return;
    const created = createNewOrder(activeTenant.slug, {
      customerName: 'Cliente Online Domicilio',
      customerPhone: '76264631',
      modality: 'delivery',
      deliveryAddress: 'Av. Principal #210 (Ref. frente a la plaza)',
      deliveryMapLink: buildGoogleMapsLink(-17.7833, -63.1821),
      deliveryFeeBs: activeTenant.deliveryFeeBs,
      orderSource: 'online',
      paymentMethod: 'qr',
      paymentStatus: 'pendiente',
      generalNote: 'Empacar salsas por separado',
      items: [
        {
          lineId: `demo-${Date.now()}`,
          productId: sample.id,
          title: sample.title,
          image: sample.image,
          basePriceBs: sample.priceBs,
          extrasPriceBs: 3,
          unitPriceBs: sample.priceBs + 3,
          qty: 1,
          customization: {
            cut: 'Pecho',
            preparation: 'Picante Crocante',
            side: 'Papas + Arroz con Queso',
            sauces: ['Llajua Casera', 'Mayonesa'],
            extraIds: ['extra-llajua'],
            note: 'Bien crocante',
          },
        },
      ],
      subtotalBs: sample.priceBs + 3,
      discountBs: 0,
      totalBs: sample.priceBs + 3 + activeTenant.deliveryFeeBs,
    });
    setOrders(loadTenantOrders(activeTenant.slug));
    if (soundEnabled) playKitchenChime();
    notify(`¡Pedido Online #${created.folio} entró a Cocina y registró pago en Caja!`);
  };

  const handleLogout = () => {
    clearBusinessSession();
    setKdsTvFullscreen(false);
    setAuthedSlug(null);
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

  const handleDownloadPoster = async (tableNum = selectedQrTable) => {
    const posterUrl = await renderPosterCanvasForTable(tableNum);
    const link = document.createElement('a');
    link.download = `${activeTenant.slug}-qr-${
      tableNum === 0 ? 'bio-general' : `mesa-${tableNum}`
    }.png`;
    link.href = posterUrl;
    link.click();
    notify(`Cartel QR ${tableNum === 0 ? 'General' : `Mesa #${tableNum}`} descargado`);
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
      notify('Escribe el nombre del plato');
      return;
    }
    const clean: ProductItem = {
      ...editingProduct,
      title: sanitizeText(editingProduct.title.trim(), 46),
      subtitle:
        sanitizeText(editingProduct.subtitle.trim(), 70) || 'Preparado al momento',
      priceBs: Math.max(1, Number(editingProduct.priceBs) || 1),
      portions: sanitizeText(editingProduct.portions.trim(), 18) || '1 pers.',
      prepTime: sanitizeText(editingProduct.prepTime.trim(), 16) || '10 min',
    };
    if (isCreatingProduct) {
      handleUpdateProducts([clean, ...products]);
      notify(`Plato "${clean.title}" publicado`);
    } else {
      handleUpdateProducts(products.map((p) => (p.id === clean.id ? clean : p)));
      notify(`Plato "${clean.title}" actualizado`);
    }
    setEditingProduct(null);
    setIsCreatingProduct(false);
  };

  return (
    <div
      className={`app-shell is-business-portal ${
        kdsTvFullscreen && activeTab === 'kds' ? 'is-kds-tv-fullscreen' : ''
      }`}
      style={tenantThemeStyle}
    >
      <div className="app-container is-business-container">
        {/* Cabecera Ejecutiva (se oculta en Modo Pantalla Completa TV Cocina para maximizar las comandas) */}
        {!(kdsTvFullscreen && activeTab === 'kds') && (
          <>
            <header className="biz-portal-header">
              <div className="biz-portal-brand">
                <BrandLogo tenant={activeTenant} showGreeting={false} />
                <div className="biz-session-pills">
                  <span className="biz-user-chip">
                    Negocio: <strong>@{activeTenant.ownerUsername}</strong>
                  </span>
                  <span className="biz-live-indicator">
                    <span className="live-pulse-dot" />
                    EN VIVO • {formatBs(stats.totalSales)} hoy
                  </span>
                </div>
              </div>

              <div className="biz-portal-actions">
                <button
                  type="button"
                  className={`biz-top-btn ${soundEnabled ? 'is-sound-on' : ''}`}
                  onClick={() => setSoundEnabled((s) => !s)}
                >
                  {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  <span>{soundEnabled ? 'Timbre ON' : 'Silencio'}</span>
                </button>

                <a
                  href={`/?negocio=${encodeURIComponent(activeTenant.slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="biz-top-btn"
                >
                  <ExternalLink size={15} />
                  <span>Sección 1: Menú Clientes</span>
                </a>

                <button
                  type="button"
                  className="biz-top-btn is-logout"
                  onClick={handleLogout}
                >
                  <LogOut size={15} />
                  <span>Cerrar Sesión</span>
                </button>
              </div>
            </header>

            {/* Navegación clara de las Estaciones Operativas del Restaurante */}
            <nav
              className="master-tabs-row"
              role="tablist"
              aria-label="Estaciones del restaurante"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mesero'}
                className={`master-tab-pill ${activeTab === 'mesero' ? 'is-active' : ''}`}
                onClick={() => switchStationTab('mesero')}
              >
                <Utensils size={16} />
                <span>1. Mesero / Salón</span>
                {stats.waiterAlertsCount > 0 && (
                  <span className="tab-alert-badge">{stats.waiterAlertsCount}</span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'caja'}
                className={`master-tab-pill ${activeTab === 'caja' ? 'is-active' : ''}`}
                onClick={() => switchStationTab('caja')}
              >
                <Calculator size={16} />
                <span>2. Caja POS</span>
                {stats.pendingPaymentsCount > 0 && (
                  <span className="tab-alert-badge">{stats.pendingPaymentsCount}</span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'kds'}
                className={`master-tab-pill ${activeTab === 'kds' ? 'is-active' : ''}`}
                onClick={() => switchStationTab('kds')}
              >
                <ChefHat size={16} />
                <span>3. Cocina KDS ({stats.activeCount})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'menu'}
                className={`master-tab-pill ${activeTab === 'menu' ? 'is-active' : ''}`}
                onClick={() => switchStationTab('menu')}
              >
                <UtensilsCrossed size={16} />
                <span>4. Menú y Config</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'qr'}
                className={`master-tab-pill ${activeTab === 'qr' ? 'is-active' : ''}`}
                onClick={() => switchStationTab('qr')}
              >
                <QrCode size={16} />
                <span>Códigos QR Mesas</span>
              </button>
            </nav>
          </>
        )}

        {/* ESTACIÓN 1 DE PERSONAL: MESERO Y SALÓN EN VIVO (/mesero) */}
        {activeTab === 'mesero' && (
          <WaiterFloorView
            tenant={activeTenant}
            products={products}
            orders={orders}
            tables={tables}
            reservations={reservations}
            tableCalls={tableCalls}
            soundEnabled={soundEnabled}
            onDataChanged={() => {
              setOrders(loadTenantOrders(activeTenant.slug));
              setTables(loadTenantTables(activeTenant.slug, activeTenant.tableCount));
              setReservations(loadTenantReservations(activeTenant.slug));
              setTableCalls(loadTenantTableCalls(activeTenant.slug));
            }}
            onNotify={notify}
          />
        )}

        {/* ESTACIÓN 2 DE PERSONAL: TERMINAL POS DE CAJAS (/caja) */}
        {activeTab === 'caja' && (
          <CashierPosView
            tenant={activeTenant}
            products={products}
            orders={orders}
            tables={tables}
            reservations={reservations}
            tableCalls={tableCalls}
            soundEnabled={soundEnabled}
            onOrdersChanged={() => {
              setOrders(loadTenantOrders(activeTenant.slug));
              setTables(loadTenantTables(activeTenant.slug, activeTenant.tableCount));
              setReservations(loadTenantReservations(activeTenant.slug));
              setTableCalls(loadTenantTableCalls(activeTenant.slug));
            }}
            onVerifyOnlinePayment={handleVerifyOnlinePayment}
            onPreviewReceipt={setReceiptPreview}
            onNotify={notify}
          />
        )}

        {/* ESTACIÓN 3: MONITOR EXCLUSIVO DE COCINA KDS (/cocina) */}
        {activeTab === 'kds' && (
          <section className="kds-section" aria-label="Tablero de Comandas de Cocina">
            {/* RESUMEN DE PRODUCCIÓN AGRUPADO ("TOTAL EN FUEGO / FREIDORA") + BOTÓN MODO TV */}
            <div className="fryer-summary-bar">
              <div className="fryer-summary-head">
                <div className="fryer-title-group">
                  <span className="fryer-icon-pill">
                    <Flame size={15} />
                  </span>
                  <div>
                    <span className="fryer-eyebrow">
                      RESUMEN EN FUEGO / FREIDORA ({fryerProductionSummary.orderCount}{' '}
                      comandas activas)
                    </span>
                    <strong className="fryer-totals-line">
                      {fryerProductionSummary.totalUnits} platos por sacar
                      {fryerProductionSummary.goldenUnits > 0 &&
                        ` • ${fryerProductionSummary.goldenUnits} Dorado`}
                      {fryerProductionSummary.spicyUnits > 0 &&
                        ` • ${fryerProductionSummary.spicyUnits} Picante`}
                    </strong>
                  </div>
                </div>

                <div className="fryer-right-controls">
                  {kdsTvFullscreen && (
                    <button
                      type="button"
                      className={`biz-top-btn ${soundEnabled ? 'is-sound-on' : ''}`}
                      onClick={() => setSoundEnabled((s) => !s)}
                    >
                      {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                      <span>{soundEnabled ? 'Timbre ON' : 'Silencio'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`kds-tv-toggle-btn ${
                      kdsTvFullscreen ? 'is-active' : ''
                    }`}
                    onClick={toggleKdsTvMode}
                  >
                    {kdsTvFullscreen ? (
                      <>
                        <Minimize2 size={14} />
                        <span>Salir Modo TV</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 size={14} />
                        <span>Modo TV Pantalla Completa</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {fryerProductionSummary.groupedDishes.length > 0 && (
                <div className="fryer-dishes-pills">
                  {fryerProductionSummary.groupedDishes.map((d) => (
                    <span key={d.title} className="fryer-dish-chip">
                      <strong>{d.qty}×</strong> {d.title}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="kds-toolbar">
              <label className="kds-search-box">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Buscar N° comanda, cliente o mesa..."
                  value={kdsSearch}
                  onChange={(e) => setKdsSearch(e.target.value)}
                />
              </label>

              <div className="choice-chips-wrap">
                {(
                  [
                    { id: 'todas', label: 'Todas' },
                    { id: 'mesa', label: 'Salón / Mesa' },
                    { id: 'llevar', label: 'Para llevar' },
                    { id: 'delivery', label: 'Delivery' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`choice-chip ${
                      kdsModalityFilter === m.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setKdsModalityFilter(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="secondary-warm-btn"
                onClick={handleSimulateOrder}
              >
                <BellRing size={14} /> Simular Pedido Online
              </button>
            </div>

            <div className="kds-rail-board">
              {/* Riel 1: Nuevas Comandas */}
              <div className="kds-rail-col rail-nuevo">
                <div className="kds-rail-header">
                  <div>
                    <span className="kds-rail-step">PASO 1</span>
                    <h3>Nuevas en Cola</h3>
                  </div>
                  <span className="kds-col-count">{columns.nuevo.length}</span>
                </div>
                <div className="kds-col-body">
                  {columns.nuevo.length === 0 ? (
                    <div className="kds-empty-rail">Sin comandas pendientes</div>
                  ) : (
                    columns.nuevo.map((ord) => (
                      <KitchenComandaCard
                        key={ord.id}
                        order={ord}
                        tenant={activeTenant}
                        onAdvanceStatus={handleAdvanceStatus}
                        onToggleLineCheck={handleToggleLineCheck}
                        onPreviewReceipt={setReceiptPreview}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Riel 2: En Cocina / Freidora */}
              <div className="kds-rail-col rail-preparando">
                <div className="kds-rail-header">
                  <div>
                    <span className="kds-rail-step">PASO 2</span>
                    <h3>En Cocina / Fuego</h3>
                  </div>
                  <span className="kds-col-count">{columns.preparando.length}</span>
                </div>
                <div className="kds-col-body">
                  {columns.preparando.length === 0 ? (
                    <div className="kds-empty-rail">Ninguna orden en preparación</div>
                  ) : (
                    columns.preparando.map((ord) => (
                      <KitchenComandaCard
                        key={ord.id}
                        order={ord}
                        tenant={activeTenant}
                        onAdvanceStatus={handleAdvanceStatus}
                        onToggleLineCheck={handleToggleLineCheck}
                        onPreviewReceipt={setReceiptPreview}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Riel 3: Listas para Despacho */}
              <div className="kds-rail-col rail-listo">
                <div className="kds-rail-header">
                  <div>
                    <span className="kds-rail-step">PASO 3</span>
                    <h3>Listas p/ Despacho</h3>
                  </div>
                  <span className="kds-col-count">{columns.listo.length}</span>
                </div>
                <div className="kds-col-body">
                  {columns.listo.length === 0 ? (
                    <div className="kds-empty-rail">Sin órdenes para despachar</div>
                  ) : (
                    columns.listo.map((ord) => (
                      <KitchenComandaCard
                        key={ord.id}
                        order={ord}
                        tenant={activeTenant}
                        onAdvanceStatus={handleAdvanceStatus}
                        onToggleLineCheck={handleToggleLineCheck}
                        onPreviewReceipt={setReceiptPreview}
                      />
                    ))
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
                  {showDelivered ? 'Ocultar' : 'Ver'} historial despachadas/anuladas (
                  {columns.entregado.length})
                </button>
                {showDelivered && (
                  <div className="kds-tickets-grid" style={{ marginTop: 14 }}>
                    {columns.entregado.map((ord) => (
                      <KitchenComandaCard
                        key={ord.id}
                        order={ord}
                        tenant={activeTenant}
                        onAdvanceStatus={handleAdvanceStatus}
                        onToggleLineCheck={handleToggleLineCheck}
                        onPreviewReceipt={setReceiptPreview}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* MÓDULO ADMINISTRACIÓN: MENÚ, PROMOS, CREDENCIALES Y ARQUEO */}
        {activeTab === 'menu' && (
          <div className="editor-stack">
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
                    notify('Arqueo CSV descargado');
                  }}
                >
                  <FileSpreadsheet size={13} /> Exportar Arqueo CSV
                </button>
              </div>
              <div className="kpi-stat-card">
                <span>Recepción de pedidos</span>
                <strong style={{ color: activeTenant.isOpen ? '#15803d' : '#b91c1c' }}>
                  {activeTenant.isOpen ? 'ABIERTO' : 'CERRADO'}
                </strong>
                <button
                  type="button"
                  className={`stock-pill-btn ${activeTenant.isOpen ? '' : 'is-soldout'}`}
                  onClick={() => {
                    handleUpdateTenant({
                      ...activeTenant,
                      isOpen: !activeTenant.isOpen,
                    });
                    notify(
                      !activeTenant.isOpen
                        ? 'Local abierto para recibir pedidos'
                        : 'Local cerrado temporalmente'
                    );
                  }}
                >
                  Cambiar a {activeTenant.isOpen ? 'Cerrado' : 'Abierto'}
                </button>
              </div>
            </div>

            <div className="editor-panels-2">
              <form
                className="whatsapp-config-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  const nextUser =
                    usernameDraft.trim().toLowerCase().replace(/\s+/g, '') ||
                    activeTenant.ownerUsername;
                  const duplicate = tenants.some(
                    (t) =>
                      t.slug !== activeTenant.slug &&
                      t.ownerUsername.toLowerCase() === nextUser
                  );
                  if (duplicate) {
                    notify('Ese nombre de usuario ya pertenece a otro negocio.');
                    return;
                  }
                  const updatedTenant: TenantConfig = {
                    ...activeTenant,
                    name: sanitizeText(nameDraft, 32) || activeTenant.name,
                    slogan: sanitizeText(sloganDraft, 70) || activeTenant.slogan,
                    greeting: sanitizeText(greetingDraft, 50) || activeTenant.greeting,
                    whatsappLocal: waDraft.replace(/\D/g, '') || '76264631',
                    paymentBankLabel: sanitizeText(bankDraft, 70),
                    deliveryFeeBs: Math.max(0, Number(deliveryFeeDraft) || 0),
                    tableCount: Math.min(
                      30,
                      Math.max(1, Number(tableCountDraft) || 12)
                    ),
                    ownerUsername: nextUser,
                    ownerPassword: passwordDraft.trim() || activeTenant.ownerPassword,
                  };
                  handleUpdateTenant(updatedTenant);
                  saveBusinessSession({
                    tenantSlug: updatedTenant.slug,
                    username: updatedTenant.ownerUsername,
                    loginAt: Date.now(),
                  });
                  notify('Datos y credenciales del negocio guardados');
                }}
              >
                <span className="eyebrow-tag">DATOS Y CREDENCIALES DEL LOCAL</span>
                <h3 className="sheet-title">Configuración del Negocio</h3>

                <div className="checkout-grid-2">
                  <label className="form-field-label">
                    <span>Nombre comercial</span>
                    <input
                      type="text"
                      className="form-text-input"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                    />
                  </label>
                  <label className="form-field-label">
                    <span>WhatsApp pedidos y comprobantes (+591)</span>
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
                    <span>
                      <KeyRound size={12} style={{ verticalAlign: 'middle' }} /> Usuario
                      de acceso (Caja y Cocina)
                    </span>
                    <input
                      type="text"
                      className="form-text-input"
                      value={usernameDraft}
                      onChange={(e) =>
                        setUsernameDraft(
                          e.target.value.toLowerCase().replace(/\s+/g, '')
                        )
                      }
                      required
                    />
                  </label>
                  <label className="form-field-label">
                    <span>Contraseña del negocio</span>
                    <input
                      type="text"
                      className="form-text-input"
                      value={passwordDraft}
                      onChange={(e) => setPasswordDraft(e.target.value)}
                      required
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

                <label className="form-field-label">
                  <span>Cuenta / Banco para QR Simple</span>
                  <input
                    type="text"
                    className="form-text-input"
                    value={bankDraft}
                    onChange={(e) => setBankDraft(e.target.value)}
                  />
                </label>

                <label className="form-field-label">
                  <span>Color primario de marca</span>
                  <div className="color-picker-row">
                    {[
                      '#d62027',
                      '#c2410c',
                      '#b45309',
                      '#15803d',
                      '#1d4ed8',
                      '#7e22ce',
                    ].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`color-swatch ${
                          activeTenant.primaryColor.toLowerCase() === hex
                            ? 'is-selected'
                            : ''
                        }`}
                        style={{ backgroundColor: hex }}
                        onClick={() =>
                          handleUpdateTenant({ ...activeTenant, primaryColor: hex })
                        }
                      />
                    ))}
                    <input
                      type="color"
                      value={activeTenant.primaryColor}
                      onChange={(e) =>
                        handleUpdateTenant({
                          ...activeTenant,
                          primaryColor: e.target.value,
                        })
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
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await compressImageFileToDataUrl(f, 200, 0.85);
                          handleUpdateTenant({ ...activeTenant, logoUrl: url });
                          notify('Logo actualizado');
                        }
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
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await compressImageFileToDataUrl(f, 420, 0.88);
                          handleUpdateTenant({ ...activeTenant, paymentQrUrl: url });
                          notify('QR de cobro actualizado');
                        }
                      }}
                    />
                  </label>
                </div>

                {storePaymentQrUrl && (
                  <div className="qr-mini-preview-bar">
                    <img
                      src={storePaymentQrUrl}
                      alt="QR de cobro actual"
                      width={48}
                      height={48}
                    />
                    <span>QR Simple activo en Menú Online y Caja POS.</span>
                  </div>
                )}

                <button type="submit" className="checkout-primary-btn">
                  Guardar Configuración y Acceso
                </button>
              </form>

              <form
                className="whatsapp-config-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  const pct = Math.min(80, Math.max(0, Number(promoPctDraft) || 0));
                  handleUpdateTenant({
                    ...activeTenant,
                    promo: {
                      ...activeTenant.promo,
                      title: sanitizeText(promoTitleDraft, 38),
                      subtitle: sanitizeText(promoSubDraft, 48),
                      discountPct: pct,
                      targetProductId: promoTargetDraft,
                    },
                  });
                  notify(`Banner actualizado (${pct}% DCTO)`);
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
                      handleUpdateTenant({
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
                  <span>Plato asociado al banner</span>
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
                  Actualizar Banner
                </button>
              </form>
            </div>

            <div className="section-header">
              <h3 className="section-title">
                Catálogo del Negocio ({products.length} platos)
              </h3>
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
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const url = await compressImageFileToDataUrl(f, 480, 0.82);
                              handleUpdateProducts(
                                products.map((p) =>
                                  p.id === dish.id ? { ...p, image: url } : p
                                )
                              );
                              notify('Foto actualizada');
                            }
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
                              handleUpdateProducts(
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
                              handleUpdateProducts(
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

                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={`stock-pill-btn ${available ? '' : 'is-soldout'}`}
                            onClick={() =>
                              handleUpdateProducts(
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
                            title="Editar plato"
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
                              handleUpdateProducts(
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
                                handleUpdateProducts(
                                  products.filter((p) => p.id !== dish.id)
                                );
                                setConfirmDeleteProdId(null);
                                notify(`Plato "${dish.title}" eliminado`);
                              } else {
                                setConfirmDeleteProdId(dish.id);
                                notify('Pulsa otra vez para confirmar eliminar');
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

        {/* MÓDULO QR: GENERADOR DE CÓDIGOS QR */}
        {activeTab === 'qr' && (
          <div className="qr-studio-grid">
            <div className="qr-controls-card">
              <span className="eyebrow-tag">IMPRESIÓN Y REDES SOCIALES</span>
              <h3 className="sheet-title">Códigos QR de {activeTenant.name}</h3>
              <p className="customizer-desc">
                Cada código QR abre el menú exclusivo de{' '}
                <strong>{activeTenant.name}</strong> para tus clientes (Sección 1) y
                autocompleta la mesa o el pedido en línea desde casa.
              </p>

              <div className="qr-table-buttons">
                <button
                  type="button"
                  className={`choice-chip ${selectedQrTable === 0 ? 'is-selected' : ''}`}
                  onClick={() => setSelectedQrTable(0)}
                >
                  QR General (Pedidos desde Casa / Redes)
                </button>
                {Array.from(
                  { length: activeTenant.tableCount },
                  (_, idx) => idx + 1
                ).map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`choice-chip ${
                      selectedQrTable === num ? 'is-selected' : ''
                    }`}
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
                    notify('Enlace del cliente copiado');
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
                  alt="Código QR del menú"
                  className="qr-code-image"
                  width={220}
                  height={220}
                />
              )}
              <div className="qr-preview-actions">
                <button
                  type="button"
                  className="checkout-primary-btn is-inline"
                  onClick={() => handleDownloadPoster(selectedQrTable)}
                >
                  <Download size={15} /> Descargar Cartel PNG
                </button>
                <a
                  href={targetMenuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="secondary-warm-btn"
                >
                  <ExternalLink size={15} /> Abrir como Cliente
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL CREAR / EDITAR PLATO */}
      {editingProduct && (
        <div className="modal-backdrop" onClick={() => setEditingProduct(null)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={isCreatingProduct ? 'Agregar plato' : 'Editar plato'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <h3 className="sheet-title">
                {isCreatingProduct
                  ? 'Agregar Nuevo Plato'
                  : `Editar: ${editingProduct.title}`}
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
                  Elegir presa/extras{' '}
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

      {toastMessage && (
        <div className="app-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
