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
  BellRing,
  Bike,
  Calculator,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Heart,
  Home,
  LayoutGrid,
  Link2,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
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
import { ShowroomFloorView } from './components/ShowroomFloorView';
import { TableMapReservationModal } from './components/TableMapReservationModal';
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
  computeLiveTablesOverview,
  createNewOrder,
  createTableServiceCall,
  darkenHex,
  formatDateHuman,
  getEffectivePaymentQrUrl,
  getStatusLabel,
  getTenantSlugFromUrl,
  hexToRgba,
  isSafeHttpUrl,
  loadLastOrderId,
  loadLastReservationId,
  loadSavedCustomerProfile,
  loadTenantOrders,
  loadTenantProducts,
  loadTenantReservations,
  loadTenantTableCalls,
  loadTenants,
  loadTenantTables,
  navigateApp,
  OrderItemCustomization,
  OrderLineItem,
  OrderModality,
  OrderRecord,
  PaymentMethod,
  RestaurantTable,
  sanitizeText,
  saveCustomerProfile,
  saveLastOrderId,
  saveLastReservationId,
  subscribeRealtime,
  TableCallReason,
  TableReservation,
  TableServiceCall,
} from './utils/tenantStore';

type NavTab = 'home' | 'menu' | 'orders' | 'offers' | 'favorites';
type QuickFilter = 'all' | 'favorites' | 'spicy' | 'under50' | 'fast';
type SortOption = 'featured' | 'priceAsc' | 'priceDesc' | 'fastest';

export function CustomerApp() {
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

  const savedProfile = useMemo(() => loadSavedCustomerProfile(), []);

  const [products, setProducts] = useState<ProductItem[]>(() =>
    loadTenantProducts(activeSlug)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadTenantOrders(activeSlug)
  );
  const [tables, setTables] = useState<RestaurantTable[]>(() =>
    loadTenantTables(activeSlug, activeTenant?.tableCount ?? 12)
  );
  const [reservations, setReservations] = useState<TableReservation[]>(() =>
    loadTenantReservations(activeSlug)
  );
  const [tableCalls, setTableCalls] = useState<TableServiceCall[]>(() =>
    loadTenantTableCalls(activeSlug)
  );
  const [lastReservationId, setLastReservationId] = useState<string | null>(() =>
    loadLastReservationId(activeSlug)
  );
  const [tablesModalMode, setTablesModalMode] = useState<'walkin' | 'reserve' | null>(
    null
  );
  // ANTES DE VER EL MENÚ: abrir primero el Showroom realista de mesas (salvo que entre con ?mesa=X directo desde un QR físico)
  const [customerStage, setCustomerStage] = useState<'showroom' | 'menu'>(() =>
    initialTableFromQr ? 'menu' : 'showroom'
  );
  const [seatedFromQrOrMap, setSeatedFromQrOrMap] = useState<boolean>(
    Boolean(initialTableFromQr)
  );
  const [paymentQrUrl, setPaymentQrUrl] = useState<string>('');

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [showAllCombos, setShowAllCombos] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Si escaneó QR de mesa (?mesa=4) abre directo en Mesa; desde casa puede cambiar a Llevar o Delivery
  const [modality, setModality] = useState<OrderModality>(
    initialTableFromQr ? 'mesa' : 'llevar'
  );
  const [tableNumber, setTableNumber] = useState<number>(initialTableFromQr ?? 1);
  const [pickupTime, setPickupTime] = useState<string>(PICKUP_TIME_OPTIONS[0]);

  // Hero carousel + swipe + auto-advance
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const dragStartX = useRef<number | null>(null);

  // Favoritos y Carrito (inicia limpio para que cada cliente arme su propio pedido real)
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [cart, setCart] = useState<OrderLineItem[]>([]);
  const [promoApplied, setPromoApplied] = useState(false);

  // Datos de checkout recordados automáticamente en localStorage para clientes recurrentes
  const [customerName, setCustomerName] = useState(savedProfile.name);
  const [customerPhone, setCustomerPhone] = useState(savedProfile.phone);
  const [deliveryAddress, setDeliveryAddress] = useState(savedProfile.address);
  const [deliveryMapLink, setDeliveryMapLink] = useState(savedProfile.mapLink);
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState<string>('');
  const [generalNote, setGeneralNote] = useState('');
  const [checkoutError, setCheckoutError] = useState('');

  // Seguimiento persistente del último pedido del cliente (cocina + verificación de pago en Caja)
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

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2500);
  };

  useEffect(() => {
    const syncSlugFromUrl = () => {
      setActiveSlug(getTenantSlugFromUrl(loadTenants()));
    };
    window.addEventListener('popstate', syncSlugFromUrl);
    return () => window.removeEventListener('popstate', syncSlugFromUrl);
  }, []);

  useEffect(() => {
    setProducts(loadTenantProducts(activeSlug));
    setOrders(loadTenantOrders(activeSlug));
    setTables(loadTenantTables(activeSlug, activeTenant?.tableCount ?? 12));
    setReservations(loadTenantReservations(activeSlug));
    setTableCalls(loadTenantTableCalls(activeSlug));
    setLastPlacedOrderId(loadLastOrderId(activeSlug));
    setLastReservationId(loadLastReservationId(activeSlug));
  }, [activeSlug, activeTenant?.tableCount]);

  useEffect(() => {
    if (!activeTenant) return;
    document.title = `${activeTenant.name} — Menú Digital QR & Pedidos Online en Bs.`;
    getEffectivePaymentQrUrl(activeTenant).then(setPaymentQrUrl).catch(() => {});
  }, [activeTenant]);

  // Auto-avance del hero respetando prefers-reduced-motion
  useEffect(() => {
    if (heroPaused) return;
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
  }, [heroPaused]);

  // Sincronización en tiempo real entre pestañas (actualiza estado en Cocina, Caja, Mesas en Vivo y Reservas)
  useEffect(() => {
    return subscribeRealtime((_eventType, eventSlug) => {
      const latestTenants = loadTenants();
      setTenants(latestTenants);
      if (!eventSlug || eventSlug === activeSlug) {
        const currTenant =
          latestTenants.find((t) => t.slug === activeSlug) ?? latestTenants[0];
        setProducts(loadTenantProducts(activeSlug));
        setOrders(loadTenantOrders(activeSlug));
        setTables(loadTenantTables(activeSlug, currTenant?.tableCount ?? 12));
        setReservations(loadTenantReservations(activeSlug));
        setTableCalls(loadTenantTableCalls(activeSlug));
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

  const liveTrackedOrder = useMemo(() => {
    if (!lastPlacedOrderId) return null;
    return orders.find((o) => o.id === lastPlacedOrderId) ?? null;
  }, [lastPlacedOrderId, orders]);

  const liveTables = useMemo(
    () => computeLiveTablesOverview(tables, orders, reservations, tableCalls),
    [orders, reservations, tableCalls, tables]
  );

  const handleCallWaiterFromTable = (reason: TableCallReason) => {
    const created = createTableServiceCall(activeTenant.slug, tableNumber, reason);
    setTableCalls(loadTenantTableCalls(activeTenant.slug));
    triggerToast(`🔔 Mesa #${tableNumber}: ${created.label} enviado al Mesero`);
  };

  const freeTablesCount = useMemo(
    () => liveTables.filter((t) => t.liveState === 'libre').length,
    [liveTables]
  );

  const enabledTablesList = useMemo(
    () => tables.filter((t) => t.enabled),
    [tables]
  );

  const activeReservation = useMemo(() => {
    if (!lastReservationId) return null;
    return (
      reservations.find(
        (r) =>
          r.id === lastReservationId &&
          r.status !== 'cancelada' &&
          r.status !== 'completada'
      ) ?? null
    );
  }, [lastReservationId, reservations]);

  const handleSelectWalkInTable = (num: number) => {
    setModality('mesa');
    setTableNumber(num);
    setSeatedFromQrOrMap(true);
    setCustomerStage('menu');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mesa', String(num));
      window.history.replaceState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    triggerToast(`¡Mesa #${num} abierta! Ahora elige tus platos del menú.`);
  };

  const handleReturnToShowroom = () => {
    setCustomerStage('showroom');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const likedCount = useMemo(
    () => Object.values(likedIds).filter(Boolean).length,
    [likedIds]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const totalCartItems = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  // Mapa rápido de cantidades por producto para mostrar control inline − N + en cada tarjeta
  const cartQtyByProduct = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) {
      map[item.productId] = (map[item.productId] ?? 0) + item.qty;
    }
    return map;
  }, [cart]);

  const visibleCatalog = useMemo(() => products.filter((p) => !p.hidden), [products]);

  // Sugerencias inteligentes 1-clic (bebidas, postres o guarniciones que aún no están en el carrito)
  const quickUpsellProducts = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.productId));
    return visibleCatalog
      .filter(
        (p) =>
          p.available !== false &&
          !inCartIds.has(p.id) &&
          (p.category === 'drinks' || p.category === 'desserts' || p.category === 'sides')
      )
      .slice(0, 3);
  }, [cart, visibleCatalog]);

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
    const hasCuts =
      product.allowCustomization !== false &&
      (product.hasChickenCuts ?? product.category === 'buckets');
    addLineToCart(
      product,
      1,
      {
        cut: hasCuts ? CHICKEN_CUTS[0] : '',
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

  const decrementProductFromCart = (productId: string) => {
    setCart((prev) => {
      let targetIndex = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].productId === productId) {
          targetIndex = i;
          break;
        }
      }
      if (targetIndex === -1) return prev;
      return prev
        .map((entry, idx) =>
          idx === targetIndex ? { ...entry, qty: entry.qty - 1 } : entry
        )
        .filter((entry) => entry.qty > 0);
    });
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

  // Pedido Online: va DIRECTO a Cocina (/cocina) + envía registro de pago a Caja (/caja) + abre WhatsApp para comprobante
  const handleConfirmOrder = (e: FormEvent) => {
    e.preventDefault();
    if (!activeTenant.isOpen) {
      setCheckoutError('El local se encuentra cerrado en este momento.');
      return;
    }
    if (cart.length === 0) return;

    const rawTypedName = sanitizeText(customerName.trim(), 50);
    if (!rawTypedName && modality !== 'mesa') {
      setCheckoutError('Ingresa tu nombre para identificar tu pedido.');
      return;
    }
    const cleanName = rawTypedName || `Comensal Mesa #${tableNumber}`;
    const cleanPhone = sanitizeText(customerPhone.trim(), 20);
    const cleanAddress = sanitizeText(deliveryAddress.trim(), 120);
    const cleanMapLink = deliveryMapLink.trim();

    if (cleanMapLink && !isSafeHttpUrl(cleanMapLink)) {
      setCheckoutError(
        'El enlace de dirección debe comenzar con https:// (ej. link de Google Maps).'
      );
      return;
    }
    if (
      modality === 'delivery' &&
      !cleanAddress &&
      !deliveryCoords &&
      !cleanMapLink
    ) {
      setCheckoutError('Indica tu dirección, GPS o link exacto de Google Maps.');
      return;
    }

    // Recordar solo nombres personales reales (no marcadores genéricos de mesa)
    const isGenericTableName = /^(cliente\s+mesa|comensal\s+mesa|mesa\s*#)/i.test(
      rawTypedName
    );
    saveCustomerProfile({
      name:
        rawTypedName && !isGenericTableName ? rawTypedName : savedProfile.name,
      phone: cleanPhone || savedProfile.phone,
      address: cleanAddress || savedProfile.address,
      mapLink: cleanMapLink || savedProfile.mapLink,
    });

    setCheckoutError('');
    const created = createNewOrder(activeTenant.slug, {
      customerName: cleanName,
      customerPhone: cleanPhone,
      modality,
      tableNumber: modality === 'mesa' ? tableNumber : undefined,
      pickupTime: modality === 'llevar' ? pickupTime : undefined,
      deliveryAddress:
        modality !== 'mesa' ? cleanAddress || undefined : undefined,
      deliveryMapLink: modality !== 'mesa' && cleanMapLink ? cleanMapLink : undefined,
      deliveryCoords: modality !== 'mesa' ? deliveryCoords : undefined,
      deliveryFeeBs: deliveryFeeBs > 0 ? deliveryFeeBs : undefined,
      orderSource: 'online',
      paymentMethod,
      paymentStatus: 'pendiente',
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
    // Si pide desde casa (Para llevar / Delivery) abrir WhatsApp para comprobante; si está sentado en Mesa entra directo a Cocina y Mesero sin ventanas emergentes innecesarias
    if (modality !== 'mesa') {
      window.open(
        buildWhatsAppUrl(created, activeTenant),
        '_blank',
        'noopener,noreferrer'
      );
    } else {
      triggerToast(
        `¡Orden #${created.folio} enviada directo a Cocina para tu Mesa #${tableNumber}!`
      );
    }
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
    <div className="app-shell is-customer-portal" style={tenantThemeStyle}>
      <div className="app-container is-customer-container">
        {!activeTenant.isOpen && (
          <div className="store-closed-banner" role="alert">
            <span>
              <strong>{activeTenant.name}</strong> está cerrado temporalmente. Puedes
              explorar el menú y volver cuando abramos.
            </span>
          </div>
        )}

        {/* CABECERA EXCLUSIVA PARA CLIENTES */}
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

          <nav className="desktop-top-nav" aria-label="Navegación del menú">
            <button
              type="button"
              className={`desktop-nav-pill ${
                customerStage === 'showroom' ? 'is-active' : ''
              }`}
              onClick={handleReturnToShowroom}
            >
              <CalendarDays size={16} /> Salón ({freeTablesCount})
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${
                customerStage === 'menu' && activeTab === 'home' ? 'is-active' : ''
              }`}
              onClick={() => {
                setCustomerStage('menu');
                setActiveTab('home');
                setShowAllCombos(false);
                setActiveCategory('all');
                setQuickFilter('all');
              }}
            >
              <Home size={16} /> Destacados
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${
                customerStage === 'menu' && activeTab === 'menu' ? 'is-active' : ''
              }`}
              onClick={() => {
                setCustomerStage('menu');
                setActiveTab('menu');
                setQuickFilter('all');
                setShowAllCombos(true);
              }}
            >
              <LayoutGrid size={16} /> Menú
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${
                customerStage === 'menu' && activeTab === 'offers' ? 'is-active' : ''
              }`}
              onClick={() => {
                setCustomerStage('menu');
                setActiveTab('home');
                setPromoApplied(true);
                triggerToast(`¡${promoPct}% DCTO activado en tu pedido!`);
              }}
            >
              <Tag size={16} /> {promoPct}% Dcto
            </button>
            <button
              type="button"
              className={`desktop-nav-pill ${
                customerStage === 'menu' && activeTab === 'favorites'
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => {
                setCustomerStage('menu');
                setActiveTab('favorites');
                setQuickFilter('favorites');
                setShowAllCombos(true);
              }}
            >
              <Heart size={16} /> Favoritos ({likedCount})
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
              {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
            </button>

            <button
              type="button"
              className="icon-square-btn"
              aria-label={`Tu pedido (${totalCartItems} ítems)`}
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag size={20} strokeWidth={1.9} />
              {totalCartItems > 0 && (
                <span className="notif-badge">{totalCartItems}</span>
              )}
            </button>
          </div>
        </header>

        {/* ETAPA 1 (ANTES DEL MENÚ): SHOWROOM ARQUITECTÓNICO EN VIVO DE MESAS */}
        {customerStage === 'showroom' ? (
          <>
            {activeReservation && (
              <button
                type="button"
                className="active-reservation-strip"
                onClick={() => handleSelectWalkInTable(activeReservation.tableNumber)}
              >
                <CalendarDays size={15} />
                <span>
                  Tienes reserva activa <strong>#{activeReservation.code}</strong>: Mesa #
                  {activeReservation.tableNumber} •{' '}
                  {formatDateHuman(activeReservation.dateISO)} a las{' '}
                  {activeReservation.timeSlot} hrs ({activeReservation.guests} pers.)
                </span>
                <strong>Entrar al Menú de Mesa #{activeReservation.tableNumber} →</strong>
              </button>
            )}

            <ShowroomFloorView
              tenant={activeTenant}
              liveTables={liveTables}
              reservations={reservations}
              currentTableNumber={modality === 'mesa' ? tableNumber : null}
              savedProfile={savedProfile}
              onSelectTableForMenu={handleSelectWalkInTable}
              onSkipToTakeoutOrDelivery={(chosenMode) => {
                setModality(chosenMode);
                setCustomerStage('menu');
                triggerToast(
                  chosenMode === 'delivery'
                    ? 'Menú abierto para Delivery a domicilio'
                    : 'Menú abierto para pedido Para Llevar'
                );
              }}
              onTablesMutated={() => {
                setTables(loadTenantTables(activeTenant.slug, activeTenant.tableCount));
                setReservations(loadTenantReservations(activeTenant.slug));
              }}
              onReservationCreated={(created) => {
                setReservations(loadTenantReservations(activeTenant.slug));
                setLastReservationId(created.id);
                saveLastReservationId(activeTenant.slug, created.id);
                triggerToast(
                  `¡Reserva #${created.code} confirmada para Mesa #${created.tableNumber}!`
                );
              }}
              onNotify={triggerToast}
            />
          </>
        ) : (
          <>
        {/* ETAPA 2 (TRAS HACER CLIC EN UNA MESA): MENÚ COMPLETO Y PEDIDO EN VIVO */}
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
                <Bike size={13} /> Delivery Online
              </button>

              {modality === 'mesa' && (
                <select
                  aria-label="Número de mesa"
                  className="table-select-pill"
                  value={tableNumber}
                  onChange={(e) => handleSelectWalkInTable(Number(e.target.value))}
                >
                  {(enabledTablesList.length > 0 ? enabledTablesList : tables).map((t) => (
                    <option key={t.number} value={t.number}>
                      Mesa #{t.number} ({t.capacity}p)
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                className="live-tables-trigger-pill"
                onClick={handleReturnToShowroom}
              >
                <span className="live-green-dot" />
                <span>← Volver al Salón Showroom ({freeTablesCount} libres)</span>
              </button>
            </div>

            {liveTrackedOrder && (
              <button
                type="button"
                className="active-order-chip"
                onClick={() => setReceiptModalOrder(liveTrackedOrder)}
              >
                <span className="live-pulse-dot" />
                <span>
                  Orden #{liveTrackedOrder.folio}:{' '}
                  {getStatusLabel(liveTrackedOrder.status)} •{' '}
                  {liveTrackedOrder.paymentStatus === 'verificado'
                    ? 'Pago OK ✓'
                    : 'Pago en Caja'}
                </span>
              </button>
            )}
          </div>

          {/* BANNER DE ATENCIÓN EN MESA SIN FILAS (QR DE MESA) + ACCESO RÁPIDO A RESERVAS */}
          {modality === 'mesa' ? (
            <div className="seated-qr-live-banner">
              <div className="seated-qr-left">
                <span className="seated-qr-icon">
                  <QrCode size={18} />
                </span>
                <div>
                  <strong>
                    {seatedFromQrOrMap
                      ? `¡Mesa #${tableNumber} abierta en ${activeTenant.name}!`
                      : `Atención en Salón • Mesa #${tableNumber}`}
                  </strong>
                  <p>
                    Marca tus platos directo desde tu asiento{' '}
                    <strong>sin hacer fila en caja</strong>. Tu orden pasa al instante a
                    cocina.
                  </p>
                </div>
              </div>
              <div className="seated-qr-actions">
                <button
                  type="button"
                  className="seated-call-pill"
                  onClick={() => handleCallWaiterFromTable('mesero')}
                >
                  <BellRing size={13} /> Llamar Mesero
                </button>
                <button
                  type="button"
                  className="seated-call-pill"
                  onClick={() => handleCallWaiterFromTable('llajua_servilletas')}
                >
                  <Flame size={13} /> Pedir Llajua / Extras
                </button>
                <button
                  type="button"
                  className="seated-call-pill"
                  onClick={() => handleCallWaiterFromTable('cuenta')}
                >
                  <Receipt size={13} /> Pedir la Cuenta
                </button>
                <button
                  type="button"
                  className="seated-action-btn is-outline"
                  onClick={handleReturnToShowroom}
                >
                  ← Ver Salón ({freeTablesCount} libres)
                </button>
              </div>
            </div>
          ) : (
            <div className="seated-qr-live-banner is-home-promo">
              <div className="seated-qr-left">
                <span className="seated-qr-icon is-warm">
                  <Utensils size={17} />
                </span>
                <div>
                  <strong>
                    ¿Estás en el local o planeas venir a {activeTenant.name}?
                  </strong>
                  <p>
                    Hay <strong>{freeTablesCount} mesas libres</strong> ahora mismo para
                    sentarte sin fila o reservar por día y hora.
                  </p>
                </div>
              </div>
              <div className="seated-qr-actions">
                <button
                  type="button"
                  className="seated-action-btn"
                  onClick={handleReturnToShowroom}
                >
                  <QrCode size={13} /> Abrir Salón Showroom
                </button>
                <button
                  type="button"
                  className="seated-action-btn is-outline"
                  onClick={() => setTablesModalMode('reserve')}
                >
                  <CalendarDays size={13} /> Reservar Día y Hora
                </button>
              </div>
            </div>
          )}

          {activeReservation && (
            <button
              type="button"
              className="active-reservation-strip"
              onClick={() => setTablesModalMode('reserve')}
            >
              <CalendarDays size={15} />
              <span>
                Tienes reserva activa <strong>#{activeReservation.code}</strong>: Mesa #
                {activeReservation.tableNumber} •{' '}
                {formatDateHuman(activeReservation.dateISO)} a las{' '}
                {activeReservation.timeSlot} hrs ({activeReservation.guests} pers.)
              </span>
              <strong>Ver / Abrir Mesa →</strong>
            </button>
          )}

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

        {/* GRILLA RESPONSIVA DE 2 COLUMNAS EN PC/LAPTOP: MENÚ A LA IZQUIERDA + TU PEDIDO EN VIVO A LA DERECHA */}
        <div className="customer-main-grid">
          <div className="customer-menu-column">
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

            {/* 7 CATEGORÍAS CIRCULARES STICKY AL HACER SCROLL */}
            <div className="categories-sticky-wrap">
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
            </div>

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

            {/* TARJETAS DE COMBOS CON CONTROL INLINE − N + */}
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
                  const qtyInCart = cartQtyByProduct[product.id] ?? 0;

                  return (
                    <article
                      key={product.id}
                      className={`combo-card ${soldOut ? 'is-soldout' : ''} ${
                        qtyInCart > 0 ? 'is-in-cart' : ''
                      }`}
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
                        <h3 className="combo-title" title={product.title}>
                          {product.title}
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
                          {!soldOut &&
                            product.allowCustomization !== false &&
                            qtyInCart === 0 && (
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

                          {qtyInCart > 0 && !soldOut ? (
                            <div
                              className="card-inline-stepper"
                              aria-label={`Cantidad de ${product.title} en tu pedido`}
                            >
                              <button
                                type="button"
                                className="card-step-btn"
                                aria-label={`Quitar 1 ${product.title}`}
                                onClick={() => decrementProductFromCart(product.id)}
                              >
                                <Minus size={13} strokeWidth={2.8} />
                              </button>
                              <span className="card-step-qty">{qtyInCart}</span>
                              <button
                                type="button"
                                className="card-step-btn is-plus"
                                aria-label={`Agregar otro ${product.title}`}
                                onClick={() => quickAddProduct(product)}
                              >
                                <Plus size={13} strokeWidth={2.8} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="combo-add-btn"
                              disabled={soldOut}
                              aria-label={`Agregar ${product.title} al pedido`}
                              onClick={() => quickAddProduct(product)}
                            >
                              <Plus size={17} strokeWidth={2.8} />
                            </button>
                          )}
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
          </div>

          {/* COLUMNA DERECHA STICKY EN PC/LAPTOP (>= 1100px): TU PEDIDO EN VIVO + UPSELL 1-CLIC */}
          <aside className="desktop-cart-sidebar" aria-label="Tu pedido en vivo">
            <div className="desktop-cart-card">
              <div className="desktop-cart-head">
                <div>
                  <span className="eyebrow-tag">
                    {modality === 'mesa'
                      ? `SALÓN • MESA #${tableNumber}`
                      : modality === 'llevar'
                      ? 'PEDIDO PARA LLEVAR'
                      : 'PEDIDO DELIVERY A CASA'}
                  </span>
                  <h3 className="desktop-cart-title">
                    Tu Pedido ({totalCartItems})
                  </h3>
                </div>
                {cart.length > 0 && (
                  <button
                    type="button"
                    className="icon-tiny-btn"
                    title="Vaciar pedido"
                    aria-label="Vaciar pedido"
                    onClick={() => {
                      setCart([]);
                      triggerToast('Carrito vaciado');
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              {liveTrackedOrder && (
                <button
                  type="button"
                  className={`sidebar-live-tracker status-${liveTrackedOrder.status}`}
                  onClick={() => setReceiptModalOrder(liveTrackedOrder)}
                >
                  <span className="live-pulse-dot" />
                  <div className="sidebar-tracker-copy">
                    <strong>
                      Orden #{liveTrackedOrder.folio}:{' '}
                      {getStatusLabel(liveTrackedOrder.status)}
                    </strong>
                    <small>
                      {liveTrackedOrder.paymentStatus === 'verificado'
                        ? '✓ Pago verificado por Caja'
                        : '⏳ Envía comprobante a Caja por WhatsApp'}
                    </small>
                  </div>
                  <ArrowRight size={14} />
                </button>
              )}

              {cart.length === 0 ? (
                <div className="sidebar-empty-box">
                  <ShoppingBag size={26} strokeWidth={1.7} />
                  <p>Tu pedido está vacío</p>
                  <small>
                    Toca <strong>+</strong> en cualquier plato para enviarlo directo a
                    cocina y registrar tu pago en caja.
                  </small>
                </div>
              ) : (
                <>
                  <div className="sidebar-cart-items">
                    {cart.map((entry) => (
                      <div key={entry.lineId} className="sidebar-cart-row">
                        <img src={entry.image} alt={entry.title} width={46} height={46} />
                        <div className="sidebar-cart-info">
                          <strong>{entry.title}</strong>
                          {entry.customization.cut && (
                            <small>
                              {entry.customization.cut} •{' '}
                              {entry.customization.preparation}
                            </small>
                          )}
                          <div className="sidebar-row-foot">
                            <span className="sidebar-row-price">
                              {formatBs(entry.unitPriceBs * entry.qty)}
                            </span>
                            <button
                              type="button"
                              className="edit-line-btn"
                              onClick={() => {
                                const found = products.find(
                                  (p) => p.id === entry.productId
                                );
                                if (found) {
                                  setEditingCartLine(entry);
                                  setCustomizingProduct(found);
                                }
                              }}
                            >
                              <Pencil size={10} /> Editar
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
                          <span style={{ fontSize: '12.5px', fontWeight: 800 }}>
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

                  {/* UPSELL RÁPIDO EN 1 CLIC */}
                  {quickUpsellProducts.length > 0 && (
                    <div className="upsell-strip">
                      <span className="upsell-title">
                        <Sparkles size={12} /> ¿Le sumas bebida o postre en 1 clic?
                      </span>
                      <div className="upsell-chips-row">
                        {quickUpsellProducts.map((up) => (
                          <button
                            key={up.id}
                            type="button"
                            className="upsell-chip-btn"
                            onClick={() => quickAddProduct(up)}
                          >
                            <span>+ {up.title.split(' ').slice(0, 2).join(' ')}</span>
                            <strong>{formatBs(up.priceBs)}</strong>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTenant.promo.enabled && (
                    <div className="promo-toggle-bar">
                      <span>Cupón {activeTenant.promo.discountPct}% DCTO</span>
                      <button
                        type="button"
                        className={`promo-pill-btn ${promoApplied ? 'is-applied' : ''}`}
                        onClick={() => setPromoApplied((prev) => !prev)}
                      >
                        {promoApplied ? '✓ Aplicado' : `Aplicar ${promoPct}%`}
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
                        <span>Descuento ({promoPct}%)</span>
                        <span>−{formatBs(discountBs)}</span>
                      </div>
                    )}
                    {deliveryFeeBs > 0 && (
                      <div className="summary-line">
                        <span>Delivery</span>
                        <span>{formatBs(deliveryFeeBs)}</span>
                      </div>
                    )}
                    <div className="summary-line is-total">
                      <span>Total</span>
                      <span>{formatBs(totalBs)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="checkout-primary-btn"
                    onClick={() => setCartOpen(true)}
                  >
                    <span>Confirmar Pedido • {formatBs(totalBs)}</span>
                    <ArrowRight size={16} />
                  </button>
                  <p className="sidebar-dispatch-hint">
                    Va directo a <strong>Cocina</strong> y registra el pago en{' '}
                    <strong>Caja</strong> para enviar tu comprobante por WhatsApp.
                  </p>
                </>
              )}
            </div>
          </aside>
        </div>
          </>
        )}
      </div>

      {/* DOCK INFERIOR SOLO PARA MÓVIL / TABLET (< 1100px) — SIN DUPLICARSE EN PC */}
      <div className="bottom-nav-dock">
        {totalCartItems > 0 && !cartOpen && (
          <button
            type="button"
            className="mobile-floating-cart-bar"
            onClick={() => setCartOpen(true)}
          >
            <span className="floating-cart-count">{totalCartItems}</span>
            <span className="floating-cart-label">Ver Tu Pedido y Confirmar</span>
            <strong className="floating-cart-total">{formatBs(totalBs)} →</strong>
          </button>
        )}

        {liveTrackedOrder && (
          <button
            type="button"
            className={`live-order-bar status-${liveTrackedOrder.status}`}
            onClick={() => setReceiptModalOrder(liveTrackedOrder)}
          >
            <span className="live-pulse-dot" />
            <span>
              Orden <strong>#{liveTrackedOrder.folio}</strong>:{' '}
              <strong>{getStatusLabel(liveTrackedOrder.status)}</strong> (
              {liveTrackedOrder.paymentStatus === 'verificado'
                ? 'Pago OK ✓'
                : 'Pago en Caja'}
              )
            </span>
            <span className="live-order-bar-cta">Ver →</span>
          </button>
        )}

        <nav className="bottom-nav" aria-label="Navegación principal móvil">
          <button
            type="button"
            className={`nav-tab-btn ${customerStage === 'showroom' ? 'is-active' : ''}`}
            onClick={handleReturnToShowroom}
          >
            <CalendarDays size={20} strokeWidth={1.9} />
            <span>Salón</span>
          </button>

          <button
            type="button"
            className={`nav-tab-btn ${
              customerStage === 'menu' && activeTab === 'menu' ? 'is-active' : ''
            }`}
            onClick={() => {
              setCustomerStage('menu');
              setActiveTab('menu');
              setQuickFilter('all');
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
            className={`nav-tab-btn ${
              customerStage === 'menu' && activeTab === 'offers' ? 'is-active' : ''
            }`}
            onClick={() => {
              setCustomerStage('menu');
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
            className={`nav-tab-btn ${
              customerStage === 'menu' && activeTab === 'favorites' ? 'is-active' : ''
            }`}
            onClick={() => {
              setCustomerStage('menu');
              setActiveTab('favorites');
              setQuickFilter('favorites');
              setShowAllCombos(true);
            }}
          >
            <Heart
              size={20}
              strokeWidth={1.9}
              fill={activeTab === 'favorites' ? 'currentColor' : 'none'}
            />
            <span>Favoritos</span>
            {likedCount > 0 && <span className="nav-mini-dot">{likedCount}</span>}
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

      {/* MODAL CHECKOUT ONLINE — ENVÍO DIRECTO A COCINA + REGISTRO DE PAGO EN CAJA + WHATSAPP */}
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
                  DIRECTO A COCINA + REGISTRO DE PAGO EN CAJA
                </span>
                <h3 className="sheet-title">Confirmar Tu Pedido ({totalCartItems})</h3>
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

                {/* UPSELL EN 1 CLIC ANTES DE PAGAR */}
                {quickUpsellProducts.length > 0 && (
                  <div className="upsell-strip" style={{ marginTop: 10 }}>
                    <span className="upsell-title">
                      <Sparkles size={12} /> ¿Te falta bebida, papas o postre?
                    </span>
                    <div className="upsell-chips-row">
                      {quickUpsellProducts.map((up) => (
                        <button
                          key={up.id}
                          type="button"
                          className="upsell-chip-btn"
                          onClick={() => quickAddProduct(up)}
                        >
                          <span>+ {up.title}</span>
                          <strong>{formatBs(up.priceBs)}</strong>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* BLOQUE 1: Modalidad (ultra-corto en Mesa QR, completo con GPS/Maps en Llevar y Delivery) */}
                <div className="checkout-form-card">
                  <span className="eyebrow-tag">1. ¿CÓMO RECIBIRÁS TU PEDIDO?</span>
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

                  {modality === 'mesa' && (
                    <div className="table-qr-express-banner">
                      <QrCode size={16} />
                      <span>
                        Estás pidiendo para <strong>Salón • Mesa #{tableNumber}</strong>.
                        Solo escribe tu nombre y pasa directo a cocina.
                      </span>
                    </div>
                  )}

                  <div className="checkout-grid-2">
                    <label className="form-field-label">
                      <span>
                        {modality === 'mesa' ? 'Tu Nombre (opcional)' : 'Tu Nombre *'}
                      </span>
                      <input
                        type="text"
                        className="form-text-input"
                        placeholder={
                          modality === 'mesa'
                            ? `Ej. Carlos (o Mesa #${tableNumber})`
                            : 'Ej. Carlos Mamani'
                        }
                        value={customerName}
                        maxLength={50}
                        onChange={(e) => setCustomerName(e.target.value)}
                        required={modality !== 'mesa'}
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
                        <span>Tu Celular / WhatsApp</span>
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

                  {/* GPS y Link de Google Maps en PARA LLEVAR y DELIVERY */}
                  {(modality === 'delivery' || modality === 'llevar') && (
                    <div className="delivery-gps-box">
                      <label className="form-field-label">
                        <span>
                          {modality === 'delivery'
                            ? 'Dirección exacta de tu domicilio *'
                            : 'Dirección o referencia (opcional)'}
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
                          Link de Google Maps / Pin exacto{' '}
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

                {/* BLOQUE 2: Registro de Pago para Caja + Comprobante por WhatsApp */}
                <div className="checkout-form-card">
                  <span className="eyebrow-tag">
                    2. REGISTRO DE PAGO EN CAJA Y COMPROBANTE
                  </span>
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
                        <p>
                          Transfiere <strong>{formatBs(totalBs)}</strong>. Tu orden pasa{' '}
                          <strong>directo a Cocina</strong> y se registra en{' '}
                          <strong>Caja</strong> para que envíes tu comprobante por
                          WhatsApp (+{activeTenant.countryPrefix}{' '}
                          {activeTenant.whatsappLocal}).
                        </p>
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
                                ? 'Comprobante adjunto ✓'
                                : 'Adjuntar captura (opcional)'}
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
                    <span>Nota para cocina o caja (opcional)</span>
                    <input
                      type="text"
                      className="form-text-input"
                      placeholder="Ej. Cambio de Bs. 200, factura NIT, salsas aparte..."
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
                  className={`checkout-primary-btn ${
                    modality === 'mesa' && paymentMethod !== 'qr' ? '' : 'is-whatsapp'
                  }`}
                  disabled={!activeTenant.isOpen}
                >
                  {modality === 'mesa' && paymentMethod !== 'qr' ? (
                    <ChefHat size={18} />
                  ) : (
                    <MessageCircle size={18} />
                  )}
                  <span>
                    {!activeTenant.isOpen
                      ? 'Local Cerrado Temporalmente'
                      : modality === 'mesa' && paymentMethod !== 'qr'
                      ? `Confirmar y Enviar Directo a Cocina (Mesa #${tableNumber}) • ${formatBs(
                          totalBs
                        )}`
                      : `Enviar a Cocina y Mandar Comprobante • ${formatBs(totalBs)}`}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* COMPROBANTE Y SEGUIMIENTO EN VIVO (COCINA + VERIFICACIÓN DE PAGO EN CAJA) */}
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
                <span className="eyebrow-tag">ENVIADO A COCINA + REGISTRADO EN CAJA</span>
                <h3 className="sheet-title">
                  Pedido #{receiptModalOrder.folio} en Marcha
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

            {(() => {
              const liveOrder =
                orders.find((o) => o.id === receiptModalOrder.id) ?? receiptModalOrder;
              const liveStatus = liveOrder.status;
              const isPaidVerified = liveOrder.paymentStatus === 'verificado';

              return (
                <>
                  <div
                    className={`customer-pay-verify-banner ${
                      isPaidVerified ? 'is-verified' : 'is-pending'
                    }`}
                  >
                    {isPaidVerified ? (
                      <>
                        <CheckCircle2 size={18} />
                        <div>
                          <strong>Pago verificado por Caja ✓</strong>
                          <p>
                            El cajero confirmó tu pago de {formatBs(liveOrder.totalBs)}.
                          </p>
                        </div>
                      </>
                    ) : liveOrder.modality === 'mesa' &&
                      liveOrder.paymentMethod !== 'qr' ? (
                      <>
                        <Utensils size={18} />
                        <div>
                          <strong>
                            Cuenta abierta en Mesa #{liveOrder.tableNumber} (
                            {formatBs(liveOrder.totalBs)})
                          </strong>
                          <p>
                            Tu orden ya se está preparando en Cocina. El mesero la
                            llevará a tu mesa y podrás pagar al finalizar en mesa o caja.
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Clock size={18} />
                        <div>
                          <strong>
                            Registro de pago enviado a Caja ({formatBs(liveOrder.totalBs)})
                          </strong>
                          <p>
                            Envía la foto/captura de tu comprobante por WhatsApp al{' '}
                            <strong>
                              +{activeTenant.countryPrefix} {activeTenant.whatsappLocal}
                            </strong>{' '}
                            para que Caja lo valide mientras Cocina prepara tu orden.
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="tracker-steps">
                    <div
                      className={`tracker-step ${
                        liveStatus === 'nuevo' ? 'is-current' : 'is-done'
                      }`}
                    >
                      1. Recibido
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
                      2. En Cocina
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
                </>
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
                <span>
                  Enviar Comprobante por WhatsApp ({activeTenant.whatsappLocal})
                </span>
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
                <Copy size={15} /> Copiar Detalle del Pedido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MENÚ LATERAL DE CLIENTES + ACCESOS RÁPIDOS A LAS ESTACIONES DEL PERSONAL */}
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
                setDrawerOpen(false);
                handleReturnToShowroom();
              }}
            >
              <span>Salón Showroom ({freeTablesCount} mesas libres)</span>
              <QrCode size={15} color="#15803d" />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setCustomerStage('menu');
                setActiveTab('home');
                setShowAllCombos(false);
                setQuickFilter('all');
                setDrawerOpen(false);
              }}
            >
              <span>Menú • Destacados</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setCustomerStage('menu');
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
                setActiveTab('favorites');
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
                setDrawerOpen(false);
                setTablesModalMode('walkin');
              }}
            >
              <span>Mesas en Vivo ({freeTablesCount} libres)</span>
              <QrCode size={15} color="#15803d" />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setDrawerOpen(false);
                setTablesModalMode('reserve');
              }}
            >
              <span>Reservar Mesa por Día y Hora</span>
              <CalendarDays size={15} color="var(--brand-red)" />
            </button>

            <button
              type="button"
              className="drawer-nav-item"
              onClick={() => {
                setDrawerOpen(false);
                setCartOpen(true);
              }}
            >
              <span>Tu Pedido ({totalCartItems})</span>
              <ShoppingBag size={15} color="var(--brand-red)" />
            </button>

            {liveTrackedOrder && (
              <button
                type="button"
                className="drawer-nav-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setReceiptModalOrder(liveTrackedOrder);
                }}
              >
                <span>
                  Seguimiento #{liveTrackedOrder.folio} (
                  {getStatusLabel(liveTrackedOrder.status)})
                </span>
                <ArrowRight size={15} />
              </button>
            )}

            <div className="customer-biz-footer">
              <p>Estaciones operativas del restaurante (con usuario y clave):</p>
              <button
                type="button"
                className="customer-biz-link is-waiter-station"
                onClick={() => {
                  setDrawerOpen(false);
                  navigateApp('/mesero');
                }}
              >
                <Utensils size={14} />
                <span>Estación 1: Mesero y Salón →</span>
              </button>
              <button
                type="button"
                className="customer-biz-link is-pos-station"
                onClick={() => {
                  setDrawerOpen(false);
                  navigateApp('/caja');
                }}
              >
                <Calculator size={14} />
                <span>Estación 2: Terminal Caja POS →</span>
              </button>
              <button
                type="button"
                className="customer-biz-link is-kds-station"
                onClick={() => {
                  setDrawerOpen(false);
                  navigateApp('/cocina');
                }}
              >
                <ChefHat size={14} />
                <span>Estación 3: Monitor de Cocina →</span>
              </button>
              <button
                type="button"
                className="customer-biz-link"
                onClick={() => {
                  setDrawerOpen(false);
                  navigateApp('/panel');
                }}
              >
                <Settings size={14} />
                <span>Administración y Menú →</span>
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

      {/* MODAL PLANO EN VIVO DE MESAS (SIN FILA EN LOCAL) + RESERVAS POR DÍA Y HORA */}
      {tablesModalMode && (
        <TableMapReservationModal
          tenant={activeTenant}
          liveTables={liveTables}
          reservations={reservations}
          currentTableNumber={modality === 'mesa' ? tableNumber : null}
          initialMode={tablesModalMode}
          savedProfile={savedProfile}
          onClose={() => setTablesModalMode(null)}
          onSelectWalkInTable={handleSelectWalkInTable}
          onReservationCreated={(created) => {
            setReservations(loadTenantReservations(activeTenant.slug));
            setLastReservationId(created.id);
            saveLastReservationId(activeTenant.slug, created.id);
            triggerToast(
              `¡Reserva #${created.code} confirmada para Mesa #${created.tableNumber}!`
            );
          }}
          onToast={triggerToast}
        />
      )}

      {toastMessage && (
        <div className="app-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
