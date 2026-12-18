import {
  CSSProperties,
  FormEvent,
  PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowRight,
  Bell,
  Bike,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Home,
  LayoutGrid,
  Link2,
  MapPin,
  Menu,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Tag,
  Trash2,
  Upload,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { DishCustomizerModal } from './components/DishCustomizerModal';
import { MasterDashboardView } from './components/MasterDashboardView';
import {
  CHICKEN_CUTS,
  DEFAULT_CATEGORIES,
  DEFAULT_HERO_SLIDES,
  EXTRA_OPTIONS,
  formatBs,
  INITIAL_NOTIFICATIONS,
  PICKUP_TIME_OPTIONS,
  ProductItem,
  SIDE_CHOICES,
  TenantConfig,
} from './data/menuData';
import {
  buildGoogleMapsLink,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  compressImageFileToDataUrl,
  createNewOrder,
  createTenant,
  darkenHex,
  deleteTenant,
  getEffectivePaymentQrUrl,
  getStatusLabel,
  getTenantSlugFromUrl,
  hexToRgba,
  isSafeHttpUrl,
  loadLastOrderId,
  loadTenantOrders,
  loadTenantProducts,
  loadTenants,
  OrderItemCustomization,
  OrderLineItem,
  OrderModality,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  playKitchenChime,
  sanitizeText,
  saveLastOrderId,
  saveTenant,
  saveTenantProducts,
  subscribeRealtime,
  updateOrderStatus,
} from './utils/tenantStore';

type NavTab = 'home' | 'menu' | 'orders' | 'offers' | 'master';
type QuickFilter = 'all' | 'favorites' | 'spicy' | 'under50' | 'fast';
type SortOption = 'featured' | 'priceAsc' | 'priceDesc' | 'fastest';

export function App() {
  const [tenants, setTenants] = useState<TenantConfig[]>(() => loadTenants());
  const [activeSlug, setActiveSlug] = useState<string>(() =>
    getTenantSlugFromUrl(loadTenants())
  );

  const activeTenant = useMemo<TenantConfig>(() => {
    return tenants.find((t) => t.slug === activeSlug) ?? tenants[0];
  }, [activeSlug, tenants]);

  const initialTableFromQr = useMemo<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('mesa');
    if (!raw) return null;
    const num = Number.parseInt(raw, 10);
    return Number.isFinite(num) && num >= 1 && num <= 50 ? num : null;
  }, []);

  const [products, setProducts] = useState<ProductItem[]>(() =>
    loadTenantProducts(activeSlug)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadTenantOrders(activeSlug)
  );
  const [paymentQrUrl, setPaymentQrUrl] = useState<string>('');

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [showAllCombos, setShowAllCombos] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [modality, setModality] = useState<OrderModality>('mesa');
  const [tableNumber, setTableNumber] = useState<number>(initialTableFromQr ?? 1);
  const [pickupTime, setPickupTime] = useState<string>(PICKUP_TIME_OPTIONS[0]);

  // Hero carousel + swipe + auto-advance
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const dragStartX = useRef<number | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Favoritos y Carrito
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [cart, setCart] = useState<OrderLineItem[]>(() => {
    const initialList = loadTenantProducts(activeSlug).filter((p) => !p.hidden);
    const seed: OrderLineItem[] = [];
    if (initialList[0]) {
      seed.push({
        lineId: 'init-1',
        productId: initialList[0].id,
        title: initialList[0].title,
        image: initialList[0].image,
        basePriceBs: initialList[0].priceBs,
        extrasPriceBs: 0,
        unitPriceBs: initialList[0].priceBs,
        qty: 1,
        customization: {
          cut: CHICKEN_CUTS[0],
          preparation: 'Original Dorado',
          side: SIDE_CHOICES[0],
          sauces: ['Llajua Casera', 'Mayonesa'],
          extraIds: [],
          note: '',
        },
      });
    }
    if (initialList[1]) {
      seed.push({
        lineId: 'init-2',
        productId: initialList[1].id,
        title: initialList[1].title,
        image: initialList[1].image,
        basePriceBs: initialList[1].priceBs,
        extrasPriceBs: 0,
        unitPriceBs: initialList[1].priceBs,
        qty: 1,
        customization: {
          cut: 'Pecho',
          preparation: 'Picante Crocante',
          side: SIDE_CHOICES[0],
          sauces: ['Llajua Casera'],
          extraIds: [],
          note: '',
        },
      });
    }
    return seed;
  });
  const [promoApplied, setPromoApplied] = useState(false);

  // Datos de checkout (con GPS y link exacto de Maps tanto en Para llevar como en Delivery!)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryMapLink, setDeliveryMapLink] = useState('');
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState<string>('');
  const [generalNote, setGeneralNote] = useState('');
  const [checkoutError, setCheckoutError] = useState('');

  // Seguimiento persistente del último pedido del cliente
  const [lastPlacedOrderId, setLastPlacedOrderId] = useState<string | null>(() =>
    loadLastOrderId(activeSlug)
  );

  // Modales y edición de ítems
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [customizingProduct, setCustomizingProduct] = useState<ProductItem | null>(null);
  const [editingCartLine, setEditingCartLine] = useState<OrderLineItem | null>(null);
  const [receiptModalOrder, setReceiptModalOrder] = useState<OrderRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [breakUiMode, setBreakUiMode] = useState(false);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2500);
  };

  useEffect(() => {
    setProducts(loadTenantProducts(activeSlug));
    setOrders(loadTenantOrders(activeSlug));
    setLastPlacedOrderId(loadLastOrderId(activeSlug));
  }, [activeSlug]);

  useEffect(() => {
    if (!activeTenant) return;
    document.title = `${activeTenant.name} — Menú Digital QR & Pedidos en Bs.`;
    getEffectivePaymentQrUrl(activeTenant).then(setPaymentQrUrl).catch(() => {});
  }, [activeTenant]);

  // Auto-avance del hero respetando prefers-reduced-motion
  useEffect(() => {
    if (heroPaused || activeTab === 'master') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % DEFAULT_HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [activeTab, heroPaused]);

  // Sincronización en tiempo real entre pestañas
  useEffect(() => {
    return subscribeRealtime((eventType, eventSlug) => {
      setTenants(loadTenants());
      if (!eventSlug || eventSlug === activeSlug) {
        setProducts(loadTenantProducts(activeSlug));
        setOrders(loadTenantOrders(activeSlug));
        if (eventType === 'new_order' && soundEnabledRef.current) {
          playKitchenChime();
        }
      }
    });
  }, [activeSlug]);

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

  const switchTenant = (slug: string) => {
    setActiveSlug(slug);
    setActiveCategory('all');
    setShowAllCombos(false);
    const target = tenants.find((t) => t.slug === slug);
    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.pathname}?negocio=${encodeURIComponent(slug)}`;
      window.history.replaceState({}, '', nextUrl);
    }
    if (target) triggerToast(`Local activo: ${target.name}`);
  };

  const liveTrackedOrder = useMemo(() => {
    if (!lastPlacedOrderId) return null;
    return orders.find((o) => o.id === lastPlacedOrderId) ?? null;
  }, [lastPlacedOrderId, orders]);

  const likedCount = useMemo(
    () => Object.values(likedIds).filter(Boolean).length,
    [likedIds]
  );

  const activeKitchenCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status === 'nuevo' || o.status === 'preparando' || o.status === 'listo'
      ).length,
    [orders]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const totalCartItems = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const visibleCatalog = useMemo(() => products.filter((p) => !p.hidden), [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = visibleCatalog.filter((item) => {
      const catMatch =
        activeCategory === 'all' ||
        item.category === activeCategory ||
        Boolean(item.secondaryCategories?.includes(activeCategory as never));

      const searchMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q);

      const prepMins = Number.parseInt(item.prepTime, 10) || 15;
      const filterMatch =
        quickFilter === 'all' ||
        (quickFilter === 'favorites' && Boolean(likedIds[item.id])) ||
        (quickFilter === 'spicy' && Boolean(item.spicy)) ||
        (quickFilter === 'under50' && item.priceBs <= 50) ||
        (quickFilter === 'fast' && prepMins <= 10);

      return catMatch && searchMatch && filterMatch;
    });

    const sorted = [...matches];
    if (sortBy === 'priceAsc') sorted.sort((a, b) => a.priceBs - b.priceBs);
    else if (sortBy === 'priceDesc') sorted.sort((a, b) => b.priceBs - a.priceBs);
    else if (sortBy === 'fastest') {
      sorted.sort(
        (a, b) => (parseInt(a.prepTime, 10) || 99) - (parseInt(b.prepTime, 10) || 99)
      );
    }

    const isCuratedTop3 =
      activeTab === 'home' &&
      activeCategory === 'all' &&
      !q &&
      quickFilter === 'all' &&
      sortBy === 'featured' &&
      !showAllCombos;

    return isCuratedTop3 ? sorted.slice(0, 3) : sorted;
  }, [
    activeCategory,
    activeTab,
    likedIds,
    quickFilter,
    searchQuery,
    showAllCombos,
    sortBy,
    visibleCatalog,
  ]);

  const addLineToCart = (
    product: ProductItem,
    qty: number,
    customization: OrderItemCustomization,
    extrasUnitBs: number,
    applyPromo = false
  ) => {
    const unitPriceBs = product.priceBs + extrasUnitBs;
    const signatureKey = JSON.stringify({ id: product.id, customization });

    setCart((prev) => {
      const idx = prev.findIndex(
        (entry) =>
          JSON.stringify({ id: entry.productId, customization: entry.customization }) ===
          signatureKey
      );
      if (idx >= 0) {
        return prev.map((entry, i) =>
          i === idx ? { ...entry, qty: entry.qty + qty } : entry
        );
      }
      return [
        ...prev,
        {
          lineId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          title: product.title,
          image: product.image,
          basePriceBs: product.priceBs,
          extrasPriceBs: extrasUnitBs,
          unitPriceBs,
          qty,
          customization,
        },
      ];
    });

    if (applyPromo && activeTenant.promo.enabled) {
      setPromoApplied(true);
      triggerToast(
        `¡${product.title} agregado con ${activeTenant.promo.discountPct}% DCTO!`
      );
    } else {
      triggerToast(`Agregado: ${qty}x ${product.title}`);
    }
  };

  const replaceCartLine = (
    lineId: string,
    product: ProductItem,
    qty: number,
    customization: OrderItemCustomization,
    extrasUnitBs: number
  ) => {
    const unitPriceBs = product.priceBs + extrasUnitBs;
    setCart((prev) =>
      prev.map((entry) =>
        entry.lineId === lineId
          ? {
              ...entry,
              qty,
              basePriceBs: product.priceBs,
              extrasPriceBs: extrasUnitBs,
              unitPriceBs,
              customization,
            }
          : entry
      )
    );
    triggerToast(`Actualizado: ${product.title}`);
  };

  const quickAddProduct = (product: ProductItem, applyPromo = false) => {
    if (product.available === false) {
      triggerToast('Este plato se agotó en cocina');
      return;
    }
    addLineToCart(
      product,
      1,
      {
        cut: product.allowCustomization !== false ? CHICKEN_CUTS[0] : '',
        preparation:
          product.allowCustomization !== false
            ? product.spicy
              ? 'Picante Crocante'
              : 'Original Dorado'
            : '',
        side: product.allowCustomization !== false ? SIDE_CHOICES[0] : '',
        sauces:
          product.allowCustomization !== false ? ['Llajua Casera', 'Mayonesa'] : [],
        extraIds: [],
        note: '',
      },
      0,
      applyPromo
    );
  };

  const updateCartLineQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.lineId === lineId
            ? { ...entry, qty: Math.max(0, entry.qty + delta) }
            : entry
        )
        .filter((entry) => entry.qty > 0)
    );
  };

  const toggleLike = (product: ProductItem) => {
    setLikedIds((prev) => {
      const next = !prev[product.id];
      triggerToast(
        next ? `Guardado en favoritos: ${product.title}` : 'Quitado de favoritos'
      );
      return { ...prev, [product.id]: next };
    });
  };

  const promoPct = activeTenant.promo.enabled ? activeTenant.promo.discountPct : 0;
  const subtotalBs = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.unitPriceBs * entry.qty, 0),
    [cart]
  );
  const discountBs =
    promoApplied && promoPct > 0
      ? Math.round(subtotalBs * (promoPct / 100) * 100) / 100
      : 0;
  const deliveryFeeBs = modality === 'delivery' ? activeTenant.deliveryFeeBs : 0;
  const totalBs = Math.max(0, subtotalBs - discountBs + deliveryFeeBs);

  // GPS + Link de Google Maps para Delivery Y Para llevar
  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      triggerToast('Tu navegador no soporta GPS. Pega el link de Google Maps.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        const mapsUrl = buildGoogleMapsLink(coords.lat, coords.lng);
        setDeliveryCoords(coords);
        setDeliveryMapLink(mapsUrl);
        if (!deliveryAddress.trim()) {
          setDeliveryAddress(`Pin GPS exacto (${coords.lat}, ${coords.lng})`);
        }
        setGpsLoading(false);
        triggerToast('Ubicación GPS y link de Maps listos');
      },
      () => {
        setGpsLoading(false);
        triggerToast('No se pudo obtener GPS. Puedes pegar el link de Google Maps.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleReceiptUpload = async (file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 520, 0.78);
      setPaymentReceiptUrl(dataUrl);
      triggerToast('Comprobante QR adjuntado');
    } catch {
      triggerToast('No se pudo leer la imagen del comprobante');
    }
  };

  const handleConfirmOrder = (e: FormEvent) => {
    e.preventDefault();
    if (!activeTenant.isOpen) {
      setCheckoutError('El local se encuentra cerrado en este momento.');
      return;
    }
    if (cart.length === 0) return;

    const cleanName = sanitizeText(customerName.trim(), 50);
    if (!cleanName) {
      setCheckoutError('Ingresa tu nombre para identificar tu pedido.');
      return;
    }
    const cleanMapLink = deliveryMapLink.trim();
    if (cleanMapLink && !isSafeHttpUrl(cleanMapLink)) {
      setCheckoutError(
        'El enlace de dirección debe comenzar con https:// (ej. link de Google Maps).'
      );
      return;
    }
    if (
      modality === 'delivery' &&
      !deliveryAddress.trim() &&
      !deliveryCoords &&
      !cleanMapLink
    ) {
      setCheckoutError('Indica tu dirección, GPS o link exacto de Google Maps.');
      return;
    }

    setCheckoutError('');
    const created = createNewOrder(activeTenant.slug, {
      customerName: cleanName,
      customerPhone: sanitizeText(customerPhone.trim(), 20),
      modality,
      tableNumber: modality === 'mesa' ? tableNumber : undefined,
      pickupTime: modality === 'llevar' ? pickupTime : undefined,
      deliveryAddress:
        modality !== 'mesa' ? sanitizeText(deliveryAddress.trim(), 120) || undefined : undefined,
      deliveryMapLink: modality !== 'mesa' && cleanMapLink ? cleanMapLink : undefined,
      deliveryCoords: modality !== 'mesa' ? deliveryCoords : undefined,
      deliveryFeeBs: deliveryFeeBs > 0 ? deliveryFeeBs : undefined,
      paymentMethod,
      paymentReceiptUrl:
        paymentMethod === 'qr' && paymentReceiptUrl ? paymentReceiptUrl : undefined,
      generalNote: sanitizeText(generalNote.trim(), 120) || undefined,
      items: cart,
      subtotalBs,
      discountBs,
      totalBs,
    });

    setOrders(loadTenantOrders(activeTenant.slug));
    setLastPlacedOrderId(created.id);
    saveLastOrderId(activeTenant.slug, created.id);
    setCart([]);
    setPromoApplied(false);
    setPaymentReceiptUrl('');
    setGeneralNote('');
    setCartOpen(false);
    setReceiptModalOrder(created);

    if (soundEnabled) playKitchenChime();
    window.open(buildWhatsAppUrl(created, activeTenant), '_blank', 'noopener,noreferrer');
  };

  // Pedido demo en 1 clic desde Cuenta Maestra para probar alerta sonora y KDS en vivo
  const handleCreateDemoOrder = () => {
    const sample = visibleCatalog[0] ?? products[0];
    if (!sample) return;
    const created = createNewOrder(activeTenant.slug, {
      customerName: 'Cliente Demo QR',
      customerPhone: '76264631',
      modality: 'llevar',
      pickupTime: 'En 20 minutos',
      deliveryAddress: 'Av. Principal #210 (Ref. frente a la plaza)',
      deliveryMapLink: buildGoogleMapsLink(-17.7833, -63.1821),
      paymentMethod: 'qr',
      generalNote: 'Pedido de prueba en vivo',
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
      totalBs: sample.priceBs + 3,
    });
    setOrders(loadTenantOrders(activeTenant.slug));
    if (soundEnabled) playKitchenChime();
    triggerToast(`¡Nueva comanda #${created.folio} recibida!`);
  };

  const handleHeroPointerDown = (e: PointerEvent) => {
    dragStartX.current = e.clientX;
  };
  const handleHeroPointerUp = (e: PointerEvent) => {
    if (dragStartX.current === null) return;
    const diff = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(diff) > 42) {
      setHeroIndex((prev) =>
        diff < 0
          ? (prev + 1) % DEFAULT_HERO_SLIDES.length
          : (prev - 1 + DEFAULT_HERO_SLIDES.length) % DEFAULT_HERO_SLIDES.length
      );
    }
  };

  const currentSlide = DEFAULT_HERO_SLIDES[heroIndex];
  const isExpandedGrid =
    showAllCombos ||
    activeTab === 'menu' ||
    activeCategory !== 'all' ||
    Boolean(searchQuery.trim()) ||
    quickFilter !== 'all' ||
    sortBy !== 'featured';

  const safeMapPreviewUrl = isSafeHttpUrl(deliveryMapLink)
    ? deliveryMapLink.trim()
    : deliveryCoords
    ? buildGoogleMapsLink(deliveryCoords.lat, deliveryCoords.lng)
    : '';

  return (
    <div className="app-shell" style={tenantThemeStyle}>
      <div className="app-container">
        {!activeTenant.isOpen && activeTab !== 'master' && (
          <div className="store-closed-banner" role="alert">
            <span>
              <strong>{activeTenant.name}</strong> está cerrado temporalmente. Puedes
              explorar el menú y volver cuando abramos.
            </span>
          </div>
        )}

        {/* CABECERA PRINCIPAL */}
        <header className="top-header">
          <div className="header-left">
            <button
              type="button"
              className="icon-square-btn"
              aria-label="Abrir menú lateral"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={21} strokeWidth={2.1} />
            </button>

            <BrandLogo
              tenant={activeTenant}
              tableNumber={modality === 'mesa' ? tableNumber : null}
            />
          </div>

          <nav className="desktop-top-nav" aria-label="Navegación de escritorio">
            <button
              type="button"
              className={`desktop-nav-pill ${activeTab === 'home' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('home');
                setShowAllCombos(false);
                setActiveCategory('all');
                setQuickFilter('all');
              }}
            >
              <Home size={16} /> Inicio
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${activeTab === 'menu' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('menu');
                setShowAllCombos(true);
              }}
            >
              <LayoutGrid size={16} /> Menú
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${activeTab === 'offers' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('home');
                setPromoApplied(true);
                triggerToast(`¡${promoPct}% DCTO activado en tu pedido!`);
              }}
            >
              <Tag size={16} /> {promoPct}% Dcto
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${activeTab === 'master' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('master')}
            >
              <ChefHat size={16} /> Cuenta Maestra ({activeKitchenCount})
            </button>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="modality-quick-pill"
              onClick={() => setCartOpen(true)}
              title="Cambiar modalidad de pedido"
            >
              <QrCode size={16} color="var(--brand-red)" />
              <span>
                {modality === 'mesa'
                  ? `Mesa #${tableNumber}`
                  : modality === 'llevar'
                  ? 'Para llevar'
                  : 'Delivery'}
              </span>
            </button>

            <button
              type="button"
              className="icon-square-btn"
              aria-label={`Notificaciones (${unreadCount} sin leer)`}
              onClick={() => {
                setNotifOpen(true);
                setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
              }}
            >
              <Bell size={20} strokeWidth={1.9} />
              {(unreadCount > 0 || breakUiMode) && (
                <span className="notif-badge">{breakUiMode ? '99+' : unreadCount}</span>
              )}
            </button>

            <button
              type="button"
              className="icon-square-btn"
              aria-label={`Tu pedido (${totalCartItems} ítems)`}
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag size={20} strokeWidth={1.9} />
              {(totalCartItems > 0 || breakUiMode) && (
                <span className="notif-badge">
                  {breakUiMode ? '999' : totalCartItems}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* VISTA CUENTA MAESTRA / MONITOR KDS */}
        {activeTab === 'master' ? (
          <MasterDashboardView
            tenants={tenants}
            activeTenant={activeTenant}
            products={products}
            orders={orders}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((s) => !s)}
            onSwitchTenant={switchTenant}
            onCreateTenant={(input) => {
              const created = createTenant(input);
              setTenants(loadTenants());
              setActiveSlug(created.slug);
              triggerToast(`Nueva pollería creada: ${created.name}`);
            }}
            onDeleteTenant={(slug) => {
              const next = deleteTenant(slug);
              setTenants(next);
              setActiveSlug(next[0]?.slug ?? 'krokante');
              triggerToast('Local eliminado correctamente');
            }}
            onUpdateTenant={(next) => {
              setTenants(saveTenant(next));
            }}
            onUpdateProducts={(next) => {
              setProducts(next);
              saveTenantProducts(activeTenant.slug, next);
            }}
            onAdvanceStatus={(orderId: string, nextStatus: OrderStatus) => {
              setOrders(updateOrderStatus(activeTenant.slug, orderId, nextStatus));
              triggerToast(`Comanda movida a: ${getStatusLabel(nextStatus)}`);
            }}
            onCreateDemoOrder={handleCreateDemoOrder}
            onSimulateTableScan={(tbl) => {
              if (tbl) {
                setModality('mesa');
                setTableNumber(tbl);
                triggerToast(`Simulando escaneo QR — Mesa #${tbl}`);
              } else {
                setModality('delivery');
                triggerToast('Simulando Menú General / Delivery');
              }
              setActiveTab('home');
            }}
            onBackToMenu={() => setActiveTab('home')}
            onNotify={triggerToast}
          />
        ) : (
          <>
            {/* SELECTOR DE MODALIDAD + BUSCADOR */}
            <div className="search-and-mode-wrap">
              <div className="service-mode-strip">
                <div className="mode-pills-group" role="group" aria-label="Modalidad">
                  <button
                    type="button"
                    className={`mode-pill-btn ${modality === 'mesa' ? 'is-active' : ''}`}
                    onClick={() => setModality('mesa')}
                  >
                    <Utensils size={13} /> En mesa
                  </button>
                  <button
                    type="button"
                    className={`mode-pill-btn ${modality === 'llevar' ? 'is-active' : ''}`}
                    onClick={() => setModality('llevar')}
                  >
                    <Store size={13} /> Para llevar
                  </button>
                  <button
                    type="button"
                    className={`mode-pill-btn ${
                      modality === 'delivery' ? 'is-active' : ''
                    }`}
                    onClick={() => setModality('delivery')}
                  >
                    <Bike size={13} /> Delivery
                  </button>

                  {modality === 'mesa' && (
                    <select
                      aria-label="Número de mesa"
                      className="table-select-pill"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(Number(e.target.value))}
                    >
                      {Array.from({ length: activeTenant.tableCount }, (_, i) => i + 1).map(
                        (n) => (
                          <option key={n} value={n}>
                            Mesa #{n}
                          </option>
                        )
                      )}
                    </select>
                  )}
                </div>

                <div className="demo-tenant-chip">
                  <span>Local:</span>
                  <select
                    aria-label="Cambiar de pollería demo"
                    value={activeTenant.slug}
                    onChange={(e) => switchTenant(e.target.value)}
                  >
                    {tenants.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="search-row" role="search">
                <label className="search-box" aria-label="Buscar en el menú">
                  <Search size={19} strokeWidth={2} className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Busca tu pollo favorito, cubetas, hamburguesas o bebidas..."
                    value={searchQuery}
                    maxLength={80}
                    onChange={(e) => setSearchQuery(sanitizeText(e.target.value, 80))}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      aria-label="Limpiar búsqueda"
                      onClick={() => setSearchQuery('')}
                    >
                      ×
                    </button>
                  )}
                </label>

                <button
                  type="button"
                  className={`filter-btn ${
                    quickFilter !== 'all' || sortBy !== 'featured' ? 'is-active' : ''
                  }`}
                  aria-label="Filtrar y ordenar platos"
                  onClick={() => setFilterOpen(true)}
                >
                  <SlidersHorizontal size={20} strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* BANNER HERO PROMOCIONAL */}
            <section
              className="hero-banner"
              aria-label="Promoción destacada"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
              onPointerDown={handleHeroPointerDown}
              onPointerUp={handleHeroPointerUp}
            >
              <img
                src={currentSlide.image}
                alt="Pollo crujiente artesanal con papas doradas, salsas y bebida helada"
                className="hero-bg-image"
                width={1280}
                height={720}
                loading="eager"
                fetchPriority="high"
              />
              <div className="hero-scrim" />

              <div className="hero-content">
                <span className="hero-eyebrow">{currentSlide.eyebrow}</span>
                <h1 className="hero-headline">
                  <span>{currentSlide.lines[0]}</span>
                  <span>{currentSlide.lines[1]}</span>
                  <span>{currentSlide.lines[2]}</span>
                </h1>
                <p className="hero-subcopy">
                  {currentSlide.subline1}
                  <br />
                  {currentSlide.subline2}
                </p>

                <button
                  type="button"
                  className="cta-pill-btn"
                  onClick={() => {
                    const target =
                      visibleCatalog.find(
                        (c) => c.id === currentSlide.targetProductId
                      ) ?? visibleCatalog[0];
                    if (target) setCustomizingProduct(target);
                  }}
                >
                  <span>{currentSlide.ctaText}</span>
                  <span className="cta-arrow-circle" aria-hidden="true">
                    <ArrowRight size={14} strokeWidth={2.6} />
                  </span>
                </button>
              </div>

              <button
                type="button"
                className="hero-arrow-btn is-prev"
                aria-label="Diapositiva anterior"
                onClick={() =>
                  setHeroIndex(
                    (prev) =>
                      (prev - 1 + DEFAULT_HERO_SLIDES.length) %
                      DEFAULT_HERO_SLIDES.length
                  )
                }
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="hero-arrow-btn is-next"
                aria-label="Siguiente diapositiva"
                onClick={() =>
                  setHeroIndex((prev) => (prev + 1) % DEFAULT_HERO_SLIDES.length)
                }
              >
                <ChevronRight size={18} />
              </button>

              <div className="hero-dots" role="tablist" aria-label="Diapositivas">
                {DEFAULT_HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={heroIndex === idx}
                    aria-label={`Promoción ${idx + 1}`}
                    className={`hero-dot ${heroIndex === idx ? 'is-active' : ''}`}
                    onClick={() => setHeroIndex(idx)}
                  />
                ))}
              </div>
            </section>

            {/* 7 CATEGORÍAS CIRCULARES */}
            <nav className="categories-strip" aria-label="Categorías del menú">
              {DEFAULT_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`category-item ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => {
                      setActiveCategory(cat.id);
                      if (cat.id === 'all') {
                        setShowAllCombos(false);
                        if (activeTab === 'menu') setActiveTab('home');
                      } else {
                        setShowAllCombos(true);
                      }
                    }}
                  >
                    <span className="category-avatar">
                      <img
                        src={cat.image}
                        alt={cat.label}
                        className={
                          cat.id === 'all' || cat.id === 'buckets'
                            ? 'is-bucket-focus'
                            : undefined
                        }
                        width={68}
                        height={68}
                        loading="eager"
                      />
                    </span>
                    <span className="category-label">{cat.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* ENCABEZADO COMBOS POPULARES */}
            <section aria-labelledby="combos-populares-heading">
              <div className="section-header">
                <h2 id="combos-populares-heading" className="section-title">
                  {quickFilter === 'favorites'
                    ? `Tus Favoritos (${filteredProducts.length})`
                    : activeTab === 'menu' || showAllCombos
                    ? 'Menú Completo'
                    : 'Combos Populares'}
                </h2>
                <button
                  type="button"
                  className="view-all-btn"
                  onClick={() => {
                    const nextShowAll = !showAllCombos;
                    setShowAllCombos(nextShowAll);
                    setActiveCategory('all');
                    setQuickFilter('all');
                    if (!nextShowAll && activeTab === 'menu') setActiveTab('home');
                  }}
                >
                  <span>{showAllCombos ? 'Ver Top 3' : 'Ver Todo'}</span>
                  <ArrowRight size={15} strokeWidth={2.4} />
                </button>
              </div>
            </section>

            {/* TARJETAS DE COMBOS */}
            {filteredProducts.length === 0 ? (
              <div className="empty-state-card">
                <p className="empty-state-title">
                  {quickFilter === 'favorites'
                    ? 'Aún no guardaste platos favoritos'
                    : 'No encontramos platos con ese filtro'}
                </p>
                <p className="empty-state-desc">
                  {quickFilter === 'favorites'
                    ? 'Toca el corazón en cualquier plato para encontrarlo rápido.'
                    : 'Restablece la búsqueda para explorar todas las cubetas y combos.'}
                </p>
                <button
                  type="button"
                  className="empty-reset-btn"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategory('all');
                    setQuickFilter('all');
                    setSortBy('featured');
                  }}
                >
                  Mostrar Todo el Menú
                </button>
              </div>
            ) : (
              <div
                className={`combos-grid ${isExpandedGrid ? 'is-expanded-catalog' : ''}`}
              >
                {filteredProducts.map((product, index) => {
                  const liked = Boolean(likedIds[product.id]);
                  const soldOut = product.available === false;
                  const displayTitle = breakUiMode
                    ? `${product.title} Edición Especial Súper Crocante`
                    : product.title;

                  return (
                    <article
                      key={product.id}
                      className={`combo-card ${soldOut ? 'is-soldout' : ''}`}
                      style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                    >
                      <div className="combo-card-top">
                        {soldOut ? (
                          <span className="combo-badge tone-soldout">AGOTADO</span>
                        ) : product.badge ? (
                          <span className={`combo-badge tone-${product.badge.tone}`}>
                            {product.badge.text}
                          </span>
                        ) : (
                          <span />
                        )}

                        <button
                          type="button"
                          className={`fav-heart-btn ${liked ? 'is-liked' : ''}`}
                          aria-label={
                            liked
                              ? `Quitar ${product.title} de favoritos`
                              : `Guardar ${product.title} en favoritos`
                          }
                          onClick={() => toggleLike(product)}
                        >
                          <Heart
                            size={16}
                            strokeWidth={1.9}
                            fill={liked ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>

                      <button
                        type="button"
                        className="combo-img-btn"
                        aria-label={`Personalizar ${product.title}`}
                        disabled={soldOut}
                        onClick={() => {
                          setEditingCartLine(null);
                          setCustomizingProduct(product);
                        }}
                      >
                        <img
                          src={product.image}
                          alt={product.title}
                          width={180}
                          height={150}
                          loading="eager"
                        />
                      </button>

                      <button
                        type="button"
                        className="combo-title-btn"
                        disabled={soldOut}
                        onClick={() => {
                          setEditingCartLine(null);
                          setCustomizingProduct(product);
                        }}
                      >
                        <h3 className="combo-title" title={displayTitle}>
                          {displayTitle}
                        </h3>
                      </button>

                      <p className="combo-subtitle">{product.subtitle}</p>

                      <div className="combo-meta-local">
                        <span className="meta-inline-item">
                          <Users size={11} /> {product.portions}
                        </span>
                        <span className="meta-inline-item">
                          <Clock size={11} /> {product.prepTime}
                        </span>
                      </div>

                      <div className="combo-footer">
                        <span className="combo-price">{formatBs(product.priceBs)}</span>
                        <div className="combo-card-actions">
                          {!soldOut && product.allowCustomization !== false && (
                            <button
                              type="button"
                              className="combo-customize-link"
                              onClick={() => {
                                setEditingCartLine(null);
                                setCustomizingProduct(product);
                              }}
                            >
                              Elegir presa
                            </button>
                          )}
                          <button
                            type="button"
                            className="combo-add-btn"
                            disabled={soldOut}
                            aria-label={`Agregar ${product.title} al pedido`}
                            onClick={() => quickAddProduct(product)}
                          >
                            <Plus size={17} strokeWidth={2.8} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* BANNER OFERTA EXCLUSIVA */}
            {activeTenant.promo.enabled && (
              <section
                className="offer-banner"
                aria-label="Oferta exclusiva del negocio"
              >
                <div className="offer-copy">
                  <span className="offer-eyebrow">{activeTenant.promo.eyebrow}</span>
                  <h2 className="offer-headline">{activeTenant.promo.title}</h2>
                  <p className="offer-sub">{activeTenant.promo.subtitle}</p>

                  <button
                    type="button"
                    className="offer-cta-btn"
                    onClick={() => {
                      const target =
                        visibleCatalog.find(
                          (p) => p.id === activeTenant.promo.targetProductId
                        ) ?? visibleCatalog[0];
                      if (target) quickAddProduct(target, true);
                    }}
                  >
                    <span>{activeTenant.promo.ctaLabel}</span>
                    <span className="offer-cta-circle" aria-hidden="true">
                      <ArrowRight size={11} strokeWidth={2.8} />
                    </span>
                  </button>
                </div>

                <div className="offer-center-art" aria-hidden="true">
                  <img
                    src={activeTenant.promo.image || '/images/offer-combo.jpg'}
                    alt=""
                    width={340}
                    height={190}
                    loading="eager"
                  />
                </div>

                <div className="offer-discount-seal" aria-hidden="true">
                  <span className="seal-pct">{activeTenant.promo.discountPct}%</span>
                  <span className="seal-off">DCTO</span>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* BARRA INFERIOR CON ESTADO EN VIVO DEL PEDIDO ACTIVO */}
      <div className="bottom-nav-dock">
        {liveTrackedOrder && activeTab !== 'master' && (
          <button
            type="button"
            className={`live-order-bar status-${liveTrackedOrder.status}`}
            onClick={() => setReceiptModalOrder(liveTrackedOrder)}
          >
            <span className="live-pulse-dot" />
            <span>
              Pedido <strong>#{liveTrackedOrder.folio}</strong>:{' '}
              <strong>{getStatusLabel(liveTrackedOrder.status)}</strong>
            </span>
            <span className="live-order-bar-cta">Ver estado →</span>
          </button>
        )}

        <nav className="bottom-nav" aria-label="Navegación principal">
          <button
            type="button"
            className={`nav-tab-btn ${activeTab === 'home' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab('home');
              setShowAllCombos(false);
              setActiveCategory('all');
            }}
          >
            <Home
              size={20}
              strokeWidth={2}
              fill={activeTab === 'home' ? 'currentColor' : 'none'}
            />
            <span>Inicio</span>
          </button>

          <button
            type="button"
            className={`nav-tab-btn ${activeTab === 'menu' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab('menu');
              setShowAllCombos(true);
            }}
          >
            <LayoutGrid size={20} strokeWidth={1.9} />
            <span>Menú</span>
          </button>

          <div className="nav-orders-center">
            <button
              type="button"
              className="nav-orders-fab"
              aria-label="Abrir Tu Pedido y Confirmar"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag size={21} strokeWidth={2} />
              <span className="nav-orders-label">
                {totalCartItems > 0 ? `Pedido (${totalCartItems})` : 'Pedido'}
              </span>
            </button>
          </div>

          <button
            type="button"
            className={`nav-tab-btn ${activeTab === 'offers' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab('home');
              setPromoApplied(true);
              triggerToast(`¡${promoPct}% DCTO activado!`);
            }}
          >
            <Tag size={20} strokeWidth={1.9} />
            <span>Ofertas</span>
          </button>

          <button
            type="button"
            className={`nav-tab-btn ${activeTab === 'master' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('master')}
          >
            <ChefHat size={20} strokeWidth={1.9} />
            <span>Cocina</span>
            {activeKitchenCount > 0 && (
              <span className="nav-mini-dot">{activeKitchenCount}</span>
            )}
          </button>
        </nav>
      </div>

      {/* MODAL DETALLE Y EDICIÓN DE PLATO */}
      {customizingProduct && (
        <DishCustomizerModal
          product={customizingProduct}
          initialQty={editingCartLine?.qty}
          initialCustomization={editingCartLine?.customization}
          isEditing={Boolean(editingCartLine)}
          onClose={() => {
            setCustomizingProduct(null);
            setEditingCartLine(null);
          }}
          onConfirm={(product, qty, customization, extrasUnitBs) => {
            if (editingCartLine) {
              replaceCartLine(
                editingCartLine.lineId,
                product,
                qty,
                customization,
                extrasUnitBs
              );
              setCartOpen(true);
            } else {
              addLineToCart(product, qty, customization, extrasUnitBs);
            }
            setCustomizingProduct(null);
            setEditingCartLine(null);
          }}
        />
      )}

      {/* MODAL TU PEDIDO — GPS / Link Exacto en Para llevar Y Delivery + QR + WhatsApp */}
      {cartOpen && (
        <div className="modal-backdrop" onClick={() => setCartOpen(false)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Tu Pedido"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <div>
                <span className="eyebrow-tag">
                  WHATSAPP +{activeTenant.countryPrefix} {activeTenant.whatsappLocal} Y COCINA
                </span>
                <h3 className="sheet-title">Tu Pedido ({totalCartItems})</h3>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {cart.length > 0 && (
                  <button
                    type="button"
                    className="sheet-close-btn"
                    title="Vaciar carrito"
                    aria-label="Vaciar carrito"
                    onClick={() => {
                      setCart([]);
                      triggerToast('Carrito vaciado');
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className="sheet-close-btn"
                  aria-label="Cerrar pedido"
                  onClick={() => setCartOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {cart.length === 0 ? (
              <div className="empty-state-card">
                <p className="empty-state-title">Tu carrito está vacío</p>
                <p className="empty-state-desc">
                  Elige tu presa favorita, guarnición y salsas para armar tu pedido.
                </p>
                <button
                  type="button"
                  className="empty-reset-btn"
                  onClick={() => setCartOpen(false)}
                >
                  Volver al Menú
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmOrder}>
                <div className="cart-list">
                  {cart.map((entry) => (
                    <div key={entry.lineId} className="cart-row">
                      <img src={entry.image} alt={entry.title} />
                      <div className="cart-row-info">
                        <p className="cart-row-title">{entry.title}</p>
                        <p className="cart-row-specs">
                          {[
                            entry.customization.cut
                              ? `Presa: ${entry.customization.cut}`
                              : '',
                            entry.customization.preparation,
                            entry.customization.side,
                            entry.customization.sauces.length > 0
                              ? `Salsas: ${entry.customization.sauces.join(', ')}`
                              : '',
                            entry.customization.extraIds.length > 0
                              ? `Extras: ${entry.customization.extraIds
                                  .map(
                                    (id) =>
                                      EXTRA_OPTIONS.find((e) => e.id === id)?.label
                                  )
                                  .filter(Boolean)
                                  .join(', ')}`
                              : '',
                            entry.customization.note
                              ? `Nota: "${entry.customization.note}"`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                        <div className="cart-row-bottom-meta">
                          <p className="cart-row-price">
                            {formatBs(entry.unitPriceBs * entry.qty)}
                          </p>
                          <button
                            type="button"
                            className="edit-line-btn"
                            onClick={() => {
                              const found = products.find((p) => p.id === entry.productId);
                              if (found) {
                                setCartOpen(false);
                                setEditingCartLine(entry);
                                setCustomizingProduct(found);
                              }
                            }}
                          >
                            <Pencil size={11} /> Editar
                          </button>
                        </div>
                      </div>
                      <div className="qty-controls">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => updateCartLineQty(entry.lineId, -1)}
                        >
                          −
                        </button>
                        <span style={{ fontSize: '13px', fontWeight: 800 }}>
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          className="qty-btn is-plus"
                          onClick={() => updateCartLineQty(entry.lineId, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* BLOQUE 1: Modalidad + GPS / Link exacto en Para llevar Y Delivery */}
                <div className="checkout-form-card">
                  <span className="eyebrow-tag">1. MODALIDAD DE ENTREGA</span>
                  <div className="choice-chips-wrap">
                    <button
                      type="button"
                      className={`choice-chip ${modality === 'mesa' ? 'is-selected' : ''}`}
                      onClick={() => setModality('mesa')}
                    >
                      <Utensils size={13} /> En mesa
                    </button>
                    <button
                      type="button"
                      className={`choice-chip ${modality === 'llevar' ? 'is-selected' : ''}`}
                      onClick={() => setModality('llevar')}
                    >
                      <Store size={13} /> Para llevar
                    </button>
                    <button
                      type="button"
                      className={`choice-chip ${
                        modality === 'delivery' ? 'is-selected' : ''
                      }`}
                      onClick={() => setModality('delivery')}
                    >
                      <Bike size={13} /> Delivery (+{formatBs(activeTenant.deliveryFeeBs)})
                    </button>
                  </div>

                  <div className="checkout-grid-2">
                    <label className="form-field-label">
                      <span>Tu Nombre *</span>
                      <input
                        type="text"
                        className="form-text-input"
                        placeholder="Ej. Carlos Mamani"
                        value={customerName}
                        maxLength={50}
                        onChange={(e) => setCustomerName(e.target.value)}
                        required
                      />
                    </label>

                    {modality === 'mesa' ? (
                      <label className="form-field-label">
                        <span>N° de Mesa (QR)</span>
                        <select
                          className="form-text-input"
                          value={tableNumber}
                          onChange={(e) => setTableNumber(Number(e.target.value))}
                        >
                          {Array.from(
                            { length: activeTenant.tableCount },
                            (_, i) => i + 1
                          ).map((n) => (
                            <option key={n} value={n}>
                              Mesa #{n}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <label className="form-field-label">
                        <span>Tu Celular</span>
                        <input
                          type="tel"
                          className="form-text-input"
                          placeholder="Ej. 71234567"
                          value={customerPhone}
                          maxLength={15}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                        />
                      </label>
                    )}
                  </div>

                  {modality === 'llevar' && (
                    <label className="form-field-label">
                      <span>Hora estimada de recojo</span>
                      <select
                        className="form-text-input"
                        value={pickupTime}
                        onChange={(e) => setPickupTime(e.target.value)}
                      >
                        {PICKUP_TIME_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* GPS y Link de Google Maps disponibles en PARA LLEVAR (opcional) y DELIVERY (obligatorio) */}
                  {(modality === 'delivery' || modality === 'llevar') && (
                    <div className="delivery-gps-box">
                      <label className="form-field-label">
                        <span>
                          {modality === 'delivery'
                            ? 'Dirección exacta o referencia *'
                            : 'Tu dirección o referencia (opcional, si requieres envío)'}
                        </span>
                        <input
                          type="text"
                          className="form-text-input"
                          placeholder="Zona, calle, N° de casa, color de portón..."
                          value={deliveryAddress}
                          maxLength={110}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                        />
                      </label>

                      <label className="form-field-label">
                        <span>
                          Link de Google Maps / Ubicación exacta{' '}
                          {modality === 'llevar' ? '(opcional)' : '(recomendado)'}
                        </span>
                        <div className="map-link-input-row">
                          <Link2 size={15} className="map-link-icon" />
                          <input
                            type="url"
                            className="form-text-input with-left-icon"
                            placeholder="https://maps.app.goo.gl/... o usa GPS"
                            value={deliveryMapLink}
                            maxLength={220}
                            onChange={(e) => setDeliveryMapLink(e.target.value)}
                          />
                        </div>
                      </label>

                      <div className="gps-buttons-row">
                        <button
                          type="button"
                          className="secondary-warm-btn"
                          style={{ flex: 1 }}
                          onClick={handleCaptureGps}
                        >
                          <MapPin size={14} />
                          <span>
                            {gpsLoading
                              ? 'Obteniendo GPS...'
                              : deliveryCoords
                              ? 'Actualizar mi GPS'
                              : 'Usar mi ubicación GPS'}
                          </span>
                        </button>

                        {safeMapPreviewUrl && (
                          <a
                            href={safeMapPreviewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="upload-chip-btn is-accent"
                          >
                            <ExternalLink size={13} /> Abrir mapa
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* BLOQUE 2: Pago por QR Simple */}
                <div className="checkout-form-card">
                  <span className="eyebrow-tag">2. MÉTODO DE PAGO</span>
                  <div className="choice-chips-wrap">
                    {(
                      [
                        { id: 'qr', label: 'Pago QR Simple' },
                        { id: 'efectivo', label: 'Efectivo (Bs.)' },
                        { id: 'tarjeta', label: 'Tarjeta / POS' },
                      ] as const
                    ).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        className={`choice-chip ${
                          paymentMethod === pm.id ? 'is-selected' : ''
                        }`}
                        onClick={() => setPaymentMethod(pm.id)}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === 'qr' && (
                    <div className="payment-qr-box">
                      {paymentQrUrl && (
                        <img
                          src={paymentQrUrl}
                          alt={`QR de pago de ${activeTenant.name}`}
                          className="payment-qr-thumb"
                          width={110}
                          height={110}
                        />
                      )}
                      <div className="payment-qr-details">
                        <strong>{activeTenant.paymentBankLabel}</strong>
                        <p>Escanea o guarda el QR para transferir {formatBs(totalBs)}.</p>
                        <div className="upload-buttons-row">
                          {paymentQrUrl && (
                            <a
                              href={paymentQrUrl}
                              download={`qr-pago-${activeTenant.slug}.png`}
                              className="upload-chip-btn"
                            >
                              <Download size={13} /> Guardar QR
                            </a>
                          )}
                          <label className="upload-chip-btn is-accent">
                            <Upload size={13} />
                            <span>
                              {paymentReceiptUrl
                                ? 'Comprobante ✓'
                                : 'Subir comprobante'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleReceiptUpload(f);
                              }}
                            />
                          </label>
                        </div>
                        {paymentReceiptUrl && (
                          <div className="receipt-attached-preview">
                            <img src={paymentReceiptUrl} alt="Vista previa comprobante" />
                            <button
                              type="button"
                              onClick={() => setPaymentReceiptUrl('')}
                            >
                              Quitar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <label className="form-field-label">
                    <span>Nota general (opcional)</span>
                    <input
                      type="text"
                      className="form-text-input"
                      placeholder="Ej. Cambio de Bs. 200, factura NIT..."
                      value={generalNote}
                      maxLength={100}
                      onChange={(e) => setGeneralNote(e.target.value)}
                    />
                  </label>
                </div>

                {activeTenant.promo.enabled && (
                  <div className="promo-toggle-bar">
                    <span>Oferta {activeTenant.promo.discountPct}% DCTO</span>
                    <button
                      type="button"
                      className={`promo-pill-btn ${promoApplied ? 'is-applied' : ''}`}
                      onClick={() => setPromoApplied((prev) => !prev)}
                    >
                      {promoApplied ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Check size={13} /> Aplicado
                        </span>
                      ) : (
                        `Aplicar ${activeTenant.promo.discountPct}% DCTO`
                      )}
                    </button>
                  </div>
                )}

                <div className="cart-summary">
                  <div className="summary-line">
                    <span>Subtotal</span>
                    <span>{formatBs(subtotalBs)}</span>
                  </div>
                  {promoApplied && discountBs > 0 && (
                    <div
                      className="summary-line"
                      style={{ color: '#1c7c44', fontWeight: 700 }}
                    >
                      <span>Ahorro Promo ({promoPct}%)</span>
                      <span>−{formatBs(discountBs)}</span>
                    </div>
                  )}
                  {deliveryFeeBs > 0 && (
                    <div className="summary-line">
                      <span>Envío Delivery</span>
                      <span>{formatBs(deliveryFeeBs)}</span>
                    </div>
                  )}
                  <div className="summary-line is-total">
                    <span>Total a Pagar</span>
                    <span>{formatBs(totalBs)}</span>
                  </div>
                </div>

                {checkoutError && (
                  <p className="pin-error-msg" style={{ marginTop: 8 }}>
                    {checkoutError}
                  </p>
                )}

                <button
                  type="submit"
                  className="checkout-primary-btn is-whatsapp"
                  disabled={!activeTenant.isOpen}
                >
                  <MessageCircle size={18} />
                  <span>
                    {activeTenant.isOpen
                      ? `Confirmar y enviar por WhatsApp • ${formatBs(totalBs)}`
                      : 'Local Cerrado Temporalmente'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* COMPROBANTE Y SEGUIMIENTO EN VIVO */}
      {receiptModalOrder && (
        <div className="modal-backdrop" onClick={() => setReceiptModalOrder(null)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Estado del pedido en vivo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <div>
                <span className="eyebrow-tag">
                  REGISTRADO EN CUENTA MAESTRA Y WHATSAPP
                </span>
                <h3 className="sheet-title">
                  Pedido #{receiptModalOrder.folio} Confirmado
                </h3>
              </div>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setReceiptModalOrder(null)}
              >
                <X size={18} />
              </button>
            </div>

            <p className="customizer-desc">
              Tu pedido ya ingresó en vivo a la pantalla de cocina de{' '}
              <strong>{activeTenant.name}</strong> y está listo para enviarse al
              WhatsApp{' '}
              <strong>
                +{activeTenant.countryPrefix} {activeTenant.whatsappLocal}
              </strong>
              .
            </p>

            {(() => {
              const liveStatus =
                orders.find((o) => o.id === receiptModalOrder.id)?.status ??
                receiptModalOrder.status;
              return (
                <div className="tracker-steps">
                  <div
                    className={`tracker-step ${
                      liveStatus === 'nuevo' ? 'is-current' : 'is-done'
                    }`}
                  >
                    1. Nuevo
                  </div>
                  <div
                    className={`tracker-step ${
                      liveStatus === 'preparando'
                        ? 'is-current'
                        : liveStatus === 'listo' || liveStatus === 'entregado'
                        ? 'is-done'
                        : ''
                    }`}
                  >
                    2. En cocina
                  </div>
                  <div
                    className={`tracker-step ${
                      liveStatus === 'listo'
                        ? 'is-current'
                        : liveStatus === 'entregado'
                        ? 'is-done'
                        : ''
                    }`}
                  >
                    3. Listo
                  </div>
                </div>
              );
            })()}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <a
                href={buildWhatsAppUrl(receiptModalOrder, activeTenant)}
                target="_blank"
                rel="noopener noreferrer"
                className="checkout-primary-btn is-whatsapp"
              >
                <MessageCircle size={18} />
                <span>Abrir WhatsApp ({activeTenant.whatsappLocal})</span>
              </a>

              <button
                type="button"
                className="secondary-warm-btn"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    buildWhatsAppOrderMessage(receiptModalOrder, activeTenant)
                  );
                  triggerToast('Ticket copiado al portapapeles');
                }}
              >
                <Copy size={15} /> Copiar Ticket del Pedido
              </button>

              <button
                type="button"
                className="secondary-warm-btn"
                onClick={() => {
                  setReceiptModalOrder(null);
                  setActiveTab('master');
                }}
              >
                <ChefHat size={16} /> Abrir Monitor de Cocina (Cuenta Maestra)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MENÚ LATERAL */}
      {drawerOpen && (
        <div
          className="modal-backdrop is-left-drawer"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="left-drawer"
            aria-label="Menú lateral"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <BrandLogo tenant={activeTenant} compact showGreeting={false} />
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setActiveTab('home');
                setShowAllCombos(false);
                setQuickFilter('all');
                setDrawerOpen(false);
              }}
            >
              <span>Inicio • Destacados</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setActiveTab('menu');
                setShowAllCombos(true);
                setQuickFilter('all');
                setDrawerOpen(false);
              }}
            >
              <span>Menú Completo (Bs.)</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setActiveTab('home');
                setQuickFilter('favorites');
                setShowAllCombos(true);
                setDrawerOpen(false);
              }}
            >
              <span>Mis Favoritos ({likedCount})</span>
              <Heart size={15} color="var(--brand-red)" />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setActiveTab('master');
                setDrawerOpen(false);
              }}
            >
              <span>Cuenta Maestra • Comandas ({activeKitchenCount})</span>
              <ChefHat size={16} color="var(--brand-red)" />
            </button>

            <div className="drawer-tenant-box">
              <strong>Cambiar Pollería (Multi-Tenant)</strong>
              {tenants.map((t) => (
                <button
                  key={t.slug}
                  type="button"
                  className={`choice-chip ${
                    t.slug === activeTenant.slug ? 'is-selected' : ''
                  }`}
                  onClick={() => {
                    switchTenant(t.slug);
                    setDrawerOpen(false);
                  }}
                >
                  {t.name}
                </button>
              ))}
            </div>

            <div className="break-ui-box">
              <strong style={{ fontSize: '12px' }}>Modo QA Break-UI</strong>
              <p style={{ fontSize: '11px', color: '#6b625c' }}>
                Prueba textos extremos y contadores altos en pantalla.
              </p>
              <button
                type="button"
                className={`break-ui-toggle ${breakUiMode ? 'is-on' : ''}`}
                onClick={() => {
                  setBreakUiMode((prev) => !prev);
                  triggerToast(
                    !breakUiMode ? 'Break-UI activado' : 'Modo normal restaurado'
                  );
                }}
              >
                {breakUiMode ? 'Desactivar Break-UI' : 'Activar Break-UI'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MODAL FILTROS Y ORDENAMIENTO */}
      {filterOpen && (
        <div className="modal-backdrop" onClick={() => setFilterOpen(false)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Filtros y orden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <h3 className="sheet-title">Filtrar y Ordenar Menú</h3>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setFilterOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="customizer-group">
              <span className="customizer-group-title">Mostrar</span>
              <div className="choice-chips-wrap">
                {(
                  [
                    { id: 'all', label: 'Todos los Platos' },
                    { id: 'favorites', label: `Favoritos (${likedCount})` },
                    { id: 'fast', label: 'Más rápidos (≤ 10 min)' },
                    { id: 'spicy', label: 'Toque Picante' },
                    { id: 'under50', label: 'Hasta Bs. 50' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`choice-chip ${quickFilter === f.id ? 'is-selected' : ''}`}
                    onClick={() => {
                      setQuickFilter(f.id);
                      if (f.id !== 'all') setShowAllCombos(true);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="customizer-group">
              <span className="customizer-group-title">Ordenar por</span>
              <div className="choice-chips-wrap">
                {(
                  [
                    { id: 'featured', label: 'Destacados' },
                    { id: 'priceAsc', label: 'Menor precio (Bs.)' },
                    { id: 'priceDesc', label: 'Mayor precio (Bs.)' },
                    { id: 'fastest', label: 'Entrega más rápida' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`choice-chip ${sortBy === s.id ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSortBy(s.id);
                      if (s.id !== 'featured') setShowAllCombos(true);
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="checkout-primary-btn"
              onClick={() => setFilterOpen(false)}
            >
              Ver Resultados
            </button>
          </div>
        </div>
      )}

      {/* MODAL NOTIFICACIONES */}
      {notifOpen && (
        <div className="modal-backdrop" onClick={() => setNotifOpen(false)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Avisos"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <h3 className="sheet-title">Avisos de {activeTenant.name}</h3>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setNotifOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="cart-list">
              {notifications.map((item) => (
                <div key={item.id} className="cart-row">
                  <div className="cart-row-info">
                    <p className="cart-row-title">{item.title}</p>
                    <p style={{ fontSize: '12px', color: '#6b625c', marginTop: 2 }}>
                      {item.body}
                    </p>
                  </div>
                  <span style={{ fontSize: '11px', color: '#948a83', fontWeight: 600 }}>
                    {item.time}
                  </span>
                </div>
              ))}
            </div>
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
