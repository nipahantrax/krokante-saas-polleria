import QRCode from 'qrcode';
import {
  EXTRA_OPTIONS,
  formatBs,
  ProductItem,
  SEED_PRODUCTS,
  SEED_TENANTS,
  slugifyName,
  TenantConfig,
} from '../data/menuData';

export type OrderModality = 'mesa' | 'llevar' | 'delivery';
export type PaymentMethod = 'qr' | 'efectivo' | 'tarjeta';
export type PaymentStatus = 'pendiente' | 'verificado';
export type OrderSource = 'online' | 'mesero' | 'caja';
export type OrderStatus = 'nuevo' | 'preparando' | 'listo' | 'entregado' | 'cancelado';
export type AppRouteView = 'customer' | 'mesero' | 'caja' | 'cocina' | 'panel';

export interface SavedCustomerProfile {
  name: string;
  phone: string;
  address: string;
  mapLink: string;
}

export interface OrderItemCustomization {
  cut: string;         // Presa: Pecho, Pierna, Entrepierna, Ala, Mixto
  preparation: string; // Sabor: Original Dorado, Picante Crocante
  side: string;        // Guarnición
  sauces: string[];    // Salsas sin costo
  extraIds: string[];  // Extras en Bs.
  note: string;
}

export interface OrderLineItem {
  lineId: string;
  productId: string;
  title: string;
  image: string;
  basePriceBs: number;
  extrasPriceBs: number;
  unitPriceBs: number;
  qty: number;
  customization: OrderItemCustomization;
}

export interface OrderRecord {
  id: string;
  tenantSlug: string;
  folio: string;
  createdAt: number;
  updatedAt: number;
  customerName: string;
  customerPhone: string;
  modality: OrderModality;
  tableNumber?: number;
  pickupTime?: string;
  deliveryAddress?: string;
  deliveryMapLink?: string;
  deliveryCoords?: { lat: number; lng: number };
  deliveryFeeBs?: number;
  orderSource?: OrderSource;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  cashReceivedBs?: number;
  cashChangeBs?: number;
  paymentReceiptUrl?: string;
  generalNote?: string;
  items: OrderLineItem[];
  subtotalBs: number;
  discountBs: number;
  totalBs: number;
  checkedLineIds?: string[];
  tableClosed?: boolean;
  status: OrderStatus;
}

export interface BusinessSession {
  tenantSlug: string;
  username: string;
  loginAt: number;
}

const TENANTS_KEY = 'krokante_saas_tenants_v2';
const CATALOG_KEY_PREFIX = 'krokante_saas_catalog_v2_';
const ORDERS_KEY_PREFIX = 'krokante_saas_orders_v2_';
const TABLES_KEY_PREFIX = 'krokante_saas_tables_v1_';
const RESERVATIONS_KEY_PREFIX = 'krokante_saas_reservations_v1_';
const TABLE_CALLS_KEY_PREFIX = 'krokante_saas_table_calls_v1_';
const LAST_ORDER_KEY_PREFIX = 'krokante_saas_last_order_v2_';
const LAST_RESERVATION_KEY_PREFIX = 'krokante_saas_last_res_v1_';
const CUSTOMER_PROFILE_KEY = 'krokante_saas_customer_profile_v1';
const BUSINESS_SESSION_KEY = 'krokante_saas_business_session_v3';
const CHANNEL_NAME = 'krokante_saas_multitenant_v2';

export type TableZone = 'Salón Principal' | 'Ventana / Terraza' | 'Zona Familiar';
export type TableShape = 'round' | 'square' | 'rect';
export type ManualTableState = 'auto' | 'ocupada';
export type LiveTableState = 'libre' | 'ocupada' | 'reservada' | 'deshabilitada';
export type ReservationStatus = 'confirmada' | 'en_mesa' | 'completada' | 'cancelada';
export type TableCallReason = 'mesero' | 'llajua_servilletas' | 'cuenta';

export interface TableServiceCall {
  id: string;
  tableNumber: number;
  reason: TableCallReason;
  label: string;
  createdAt: number;
  resolved: boolean;
}

export interface RestaurantTable {
  number: number;
  label: string;
  capacity: number;
  zone: TableZone;
  enabled: boolean;
  manualState: ManualTableState;
  xPct: number;
  yPct: number;
  shape: TableShape;
  rotation: 0 | 90;
}

export interface TableReservation {
  id: string;
  code: string;
  tenantSlug: string;
  tableNumber: number;
  dateISO: string;
  timeSlot: string;
  guests: number;
  customerName: string;
  customerPhone: string;
  note?: string;
  status: ReservationStatus;
  createdAt: number;
}

export const RESERVATION_TIME_SLOTS = [
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
  '21:30',
] as const;

// Sanitización básica contra XSS (Skill: ciberseguridad)
export function sanitizeText(raw: string, maxLen = 120): string {
  return raw.replace(/[<>{}[\]\\]/g, '').slice(0, maxLen);
}

// Validar URLs de mapas o enlaces externos seguros
export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildGoogleMapsLink(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat},${lng}`;
}

export function loadLastOrderId(slug: string): string | null {
  try {
    return localStorage.getItem(`${LAST_ORDER_KEY_PREFIX}${slug}`);
  } catch {
    return null;
  }
}

export function saveLastOrderId(slug: string, orderId: string | null): void {
  try {
    if (orderId) {
      localStorage.setItem(`${LAST_ORDER_KEY_PREFIX}${slug}`, orderId);
    } else {
      localStorage.removeItem(`${LAST_ORDER_KEY_PREFIX}${slug}`);
    }
  } catch {
    // noop
  }
}

export function loadSavedCustomerProfile(): SavedCustomerProfile {
  try {
    const raw = localStorage.getItem(CUSTOMER_PROFILE_KEY);
    if (!raw) return { name: '', phone: '', address: '', mapLink: '' };
    const p = JSON.parse(raw) as Partial<SavedCustomerProfile>;
    return {
      name: p.name ?? '',
      phone: p.phone ?? '',
      address: p.address ?? '',
      mapLink: p.mapLink ?? '',
    };
  } catch {
    return { name: '', phone: '', address: '', mapLink: '' };
  }
}

export function saveCustomerProfile(profile: SavedCustomerProfile): void {
  try {
    localStorage.setItem(CUSTOMER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // noop
  }
}

// Oscurece ligeramente un hex para gradientes dinámicos por tenant
export function darkenHex(hex: string, amount = 0.18): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#a51218';
  const r = Math.max(0, Math.floor(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.floor(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.floor(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(214,32,39,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Detección Multi-Tenant por URL path (/polleria-don-pepe) o query (?negocio=polleria-don-pepe)
export function getTenantSlugFromUrl(availableTenants: TenantConfig[]): string {
  if (typeof window === 'undefined') return 'krokante';
  const params = new URLSearchParams(window.location.search);
  const qSlug = params.get('negocio') || params.get('tenant');
  if (qSlug) {
    const clean = slugifyName(qSlug);
    if (availableTenants.some((t) => t.slug === clean)) return clean;
  }

  const seg = window.location.pathname.split('/').filter(Boolean)[0];
  if (seg && seg !== 'index.html') {
    const clean = slugifyName(seg);
    if (availableTenants.some((t) => t.slug === clean)) return clean;
  }

  return availableTenants[0]?.slug ?? 'krokante';
}

export function buildTenantUrl(slug: string, tableNumber?: number | null): string {
  if (typeof window === 'undefined') {
    return tableNumber
      ? `https://krokante.app/${slug}?mesa=${tableNumber}`
      : `https://krokante.app/${slug}`;
  }
  const base = `${window.location.origin}/?negocio=${encodeURIComponent(slug)}`;
  return tableNumber ? `${base}&mesa=${tableNumber}` : base;
}

let channel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

function broadcast(type: string, tenantSlug?: string): void {
  getChannel()?.postMessage({ type, tenantSlug, timestamp: Date.now() });
  window.dispatchEvent(
    new CustomEvent('krokante-mt-sync', { detail: { type, tenantSlug } })
  );
}

export function subscribeRealtime(
  onSync: (eventType: string, tenantSlug?: string) => void
): () => void {
  const ch = getChannel();
  const handleBroadcast = (ev: MessageEvent) => {
    onSync(ev.data?.type ?? 'sync', ev.data?.tenantSlug);
  };
  const handleStorage = (ev: StorageEvent) => {
    if (
      ev.key === TENANTS_KEY ||
      ev.key?.startsWith(CATALOG_KEY_PREFIX) ||
      ev.key?.startsWith(ORDERS_KEY_PREFIX) ||
      ev.key?.startsWith(TABLES_KEY_PREFIX) ||
      ev.key?.startsWith(RESERVATIONS_KEY_PREFIX) ||
      ev.key?.startsWith(TABLE_CALLS_KEY_PREFIX)
    ) {
      onSync('storage_sync');
    }
  };
  const handleLocal = (ev: Event) => {
    const c = ev as CustomEvent<{ type?: string; tenantSlug?: string }>;
    onSync(c.detail?.type ?? 'local_sync', c.detail?.tenantSlug);
  };

  ch?.addEventListener('message', handleBroadcast);
  window.addEventListener('storage', handleStorage);
  window.addEventListener('krokante-mt-sync', handleLocal);
  return () => {
    ch?.removeEventListener('message', handleBroadcast);
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('krokante-mt-sync', handleLocal);
  };
}

// ---------- TENANTS ----------
export function loadTenants(): TenantConfig[] {
  try {
    const raw = localStorage.getItem(TENANTS_KEY);
    if (!raw) {
      localStorage.setItem(TENANTS_KEY, JSON.stringify(SEED_TENANTS));
      return SEED_TENANTS;
    }
    const parsed = JSON.parse(raw) as TenantConfig[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_TENANTS;
    return parsed.map((t) => {
      const defaultUser =
        t.slug === 'polleria-don-pepe'
          ? 'donpepe'
          : t.slug === 'krokante'
          ? 'krokante'
          : t.slug;
      const defaultPass =
        t.slug === 'polleria-don-pepe' ? 'pepe2026' : 'krokante2026';
      return {
        ...t,
        deliveryFeeBs: typeof t.deliveryFeeBs === 'number' ? t.deliveryFeeBs : 10,
        tableCount: typeof t.tableCount === 'number' ? t.tableCount : 12,
        ownerUsername: t.ownerUsername || defaultUser,
        ownerPassword: t.ownerPassword || defaultPass,
        promo:
          t.promo?.subtitle === 'Pidendo por el Menú QR'
            ? { ...t.promo, subtitle: 'Pidiendo por el Menú QR' }
            : t.promo,
      };
    });
  } catch {
    return SEED_TENANTS;
  }
}

export function deleteTenant(slug: string): TenantConfig[] {
  const list = loadTenants();
  if (list.length <= 1) return list;
  const next = list.filter((t) => t.slug !== slug);
  try {
    localStorage.setItem(TENANTS_KEY, JSON.stringify(next));
    localStorage.removeItem(`${CATALOG_KEY_PREFIX}${slug}`);
    localStorage.removeItem(`${ORDERS_KEY_PREFIX}${slug}`);
    localStorage.removeItem(`${LAST_ORDER_KEY_PREFIX}${slug}`);
    broadcast('tenant_deleted', slug);
  } catch {
    // noop
  }
  return next;
}

export function saveTenant(updated: TenantConfig): TenantConfig[] {
  const list = loadTenants();
  const next = list.map((t) => (t.slug === updated.slug ? updated : t));
  try {
    localStorage.setItem(TENANTS_KEY, JSON.stringify(next));
    broadcast('tenant_updated', updated.slug);
  } catch {
    // noop
  }
  return next;
}

export function createTenant(input: {
  name: string;
  primaryColor: string;
  whatsappLocal: string;
  username?: string;
  password?: string;
}): TenantConfig {
  const list = loadTenants();
  let baseSlug = slugifyName(input.name);
  let slug = baseSlug;
  let counter = 2;
  while (list.some((t) => t.slug === slug)) {
    slug = `${baseSlug}-${counter++}`;
  }

  const desiredUser = sanitizeText((input.username || slug).trim().toLowerCase(), 32)
    .replace(/\s+/g, '');
  let finalUser = desiredUser || slug;
  let uCount = 2;
  while (list.some((t) => t.ownerUsername.toLowerCase() === finalUser.toLowerCase())) {
    finalUser = `${desiredUser}${uCount++}`;
  }

  const created: TenantConfig = {
    id: `tenant-${Date.now()}`,
    slug,
    name: sanitizeText(input.name.trim(), 32) || 'Mi Pollería',
    badgeLabel: 'Menú QR',
    slogan: 'Pollo fresco y crocante al instante.',
    greeting: `¡Bienvenido a ${sanitizeText(input.name.trim(), 32)}!`,
    primaryColor: input.primaryColor || '#d62027',
    whatsappLocal: input.whatsappLocal.replace(/\D/g, '') || '76264631',
    countryPrefix: '591',
    paymentBankLabel: `QR Simple • ${sanitizeText(input.name.trim(), 32)}`,
    deliveryFeeBs: 10,
    tableCount: 12,
    isOpen: true,
    ownerUsername: finalUser,
    ownerPassword: input.password?.trim() || '123456',
    masterPin: '1234',
    promo: {
      enabled: true,
      eyebrow: 'OFERTA EXCLUSIVA',
      title: 'Hasta 20% DCTO',
      subtitle: 'En combos del Menú QR',
      discountPct: 20,
      ctaLabel: 'Pedir Ahora',
      targetProductId: 'cubeta-8-presas',
      image: '/images/offer-combo.jpg',
    },
  };

  try {
    localStorage.setItem(TENANTS_KEY, JSON.stringify([...list, created]));
    localStorage.setItem(
      `${CATALOG_KEY_PREFIX}${slug}`,
      JSON.stringify(SEED_PRODUCTS.map((p) => ({ ...p })))
    );
    broadcast('tenant_created', slug);
  } catch {
    // noop
  }
  return created;
}

// ---------- PRODUCT CATALOG PER TENANT ----------
export function loadTenantProducts(slug: string): ProductItem[] {
  try {
    const key = `${CATALOG_KEY_PREFIX}${slug}`;
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seeded = SEED_PRODUCTS.map((p) => ({ ...p }));
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as ProductItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_PRODUCTS;
  } catch {
    return SEED_PRODUCTS;
  }
}

export function saveTenantProducts(slug: string, products: ProductItem[]): void {
  try {
    localStorage.setItem(`${CATALOG_KEY_PREFIX}${slug}`, JSON.stringify(products));
    broadcast('catalog_updated', slug);
  } catch {
    // noop
  }
}

// ---------- ORDERS / KDS PER TENANT ----------
function buildSeedOrders(slug: string): OrderRecord[] {
  return [
    {
      id: `${slug}-seed-1`,
      tenantSlug: slug,
      folio: 'KR-101',
      createdAt: Date.now() - 9 * 60 * 1000,
      updatedAt: Date.now() - 5 * 60 * 1000,
      customerName: 'Familia Rojas',
      customerPhone: '71542310',
      modality: 'mesa',
      tableNumber: 4,
      orderSource: 'online',
      paymentMethod: 'qr',
      paymentStatus: 'verificado',
      generalNote: 'Traer servilletas y platos extra para niños',
      items: [
        {
          lineId: 'l1',
          productId: 'cubeta-8-presas',
          title: 'Cubeta 8 Presas Familiar',
          image: '/images/combo-bucket.jpg',
          basePriceBs: 135,
          extrasPriceBs: 3,
          unitPriceBs: 138,
          qty: 1,
          customization: {
            cut: 'Mixto (Pecho y Pierna)',
            preparation: 'Original Dorado',
            side: 'Papas + Arroz con Queso',
            sauces: ['Llajua Casera', 'Mayonesa'],
            extraIds: ['extra-llajua'],
            note: '4 presas bien doradas',
          },
        },
      ],
      subtotalBs: 138,
      discountBs: 0,
      totalBs: 138,
      status: 'preparando',
    },
    {
      id: `${slug}-seed-2`,
      tenantSlug: slug,
      folio: 'KR-102',
      createdAt: Date.now() - 3 * 60 * 1000,
      updatedAt: Date.now() - 3 * 60 * 1000,
      customerName: 'Diego Vargas',
      customerPhone: '78921400',
      modality: 'delivery',
      deliveryAddress: 'Av. Principal #420, Edif. Sol Piso 3',
      orderSource: 'online',
      paymentMethod: 'qr',
      paymentStatus: 'pendiente',
      items: [
        {
          lineId: 'l2',
          productId: 'burger-suprema',
          title: 'Combo Burger Suprema',
          image: '/images/combo-burger.jpg',
          basePriceBs: 48,
          extrasPriceBs: 8,
          unitPriceBs: 56,
          qty: 2,
          customization: {
            cut: 'Pecho',
            preparation: 'Picante Crocante',
            side: 'Papas Fritas Clásicas',
            sauces: ['Llajua Casera', 'Salsa Golf'],
            extraIds: ['extra-gaseosa'],
            note: 'Bien crocante',
          },
        },
      ],
      subtotalBs: 112,
      discountBs: 0,
      totalBs: 112,
      status: 'nuevo',
    },
    {
      id: `${slug}-seed-3`,
      tenantSlug: slug,
      folio: 'KR-100',
      createdAt: Date.now() - 14 * 60 * 1000,
      updatedAt: Date.now() - 2 * 60 * 1000,
      customerName: 'Camila Flores',
      customerPhone: '76511209',
      modality: 'llevar',
      orderSource: 'caja',
      paymentMethod: 'efectivo',
      paymentStatus: 'verificado',
      items: [
        {
          lineId: 'l3',
          productId: 'cuarto-economico',
          title: 'Cuarto Broaster Clásico',
          image: '/images/combo-crispy.jpg',
          basePriceBs: 34,
          extrasPriceBs: 0,
          unitPriceBs: 34,
          qty: 1,
          customization: {
            cut: 'Pierna',
            preparation: 'Original Dorado',
            side: 'Papas + Plátano Frito',
            sauces: ['Llajua Casera'],
            extraIds: [],
            note: 'Salsas aparte',
          },
        },
      ],
      subtotalBs: 34,
      discountBs: 0,
      totalBs: 34,
      status: 'listo',
    },
  ];
}

export function loadTenantOrders(slug: string): OrderRecord[] {
  try {
    const key = `${ORDERS_KEY_PREFIX}${slug}`;
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seeded = buildSeedOrders(slug);
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as OrderRecord[];
    return Array.isArray(parsed) ? parsed : buildSeedOrders(slug);
  } catch {
    return buildSeedOrders(slug);
  }
}

export function saveTenantOrders(
  slug: string,
  orders: OrderRecord[],
  eventType = 'orders_updated'
): void {
  try {
    localStorage.setItem(`${ORDERS_KEY_PREFIX}${slug}`, JSON.stringify(orders));
    broadcast(eventType, slug);
  } catch {
    // noop
  }
}

export function createNewOrder(
  slug: string,
  payload: Omit<
    OrderRecord,
    'id' | 'tenantSlug' | 'folio' | 'createdAt' | 'updatedAt' | 'status'
  >
): OrderRecord {
  const current = loadTenantOrders(slug);
  const nextNumber = 103 + current.length;
  const now = Date.now();
  const record: OrderRecord = {
    ...payload,
    id: `ord-${now}-${Math.random().toString(36).slice(2, 6)}`,
    tenantSlug: slug,
    folio: `KR-${nextNumber}`,
    createdAt: now,
    updatedAt: now,
    status: 'nuevo',
  };
  saveTenantOrders(slug, [record, ...current], 'new_order');
  return record;
}

export function updateOrderStatus(
  slug: string,
  orderId: string,
  nextStatus: OrderStatus
): OrderRecord[] {
  const current = loadTenantOrders(slug);
  const updated = current.map((ord) =>
    ord.id === orderId ? { ...ord, status: nextStatus, updatedAt: Date.now() } : ord
  );
  saveTenantOrders(slug, updated, 'status_changed');
  return updated;
}

// ---------- IMAGE UPLOAD COMPRESSION (Data URL seguro y ligero) ----------
export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 640,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido'));
      img.onload = () => {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// QR Simple de cobro autogenerado si el dueño aún no subió su imagen bancaria real
export async function getEffectivePaymentQrUrl(tenant: TenantConfig): Promise<string> {
  if (tenant.paymentQrUrl) return tenant.paymentQrUrl;
  const payload = `BOB|${tenant.name}|WHATSAPP:+${tenant.countryPrefix}${tenant.whatsappLocal}|${tenant.paymentBankLabel}`;
  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 2,
    color: { dark: '#1B1715', light: '#FFFFFF' },
  });
}

// ---------- LABELS & WHATSAPP BUILDER ----------
export function getModalityLabel(
  order: Pick<OrderRecord, 'modality' | 'tableNumber'>
): string {
  if (order.modality === 'mesa') return `Mesa #${order.tableNumber ?? 1}`;
  if (order.modality === 'llevar') return 'Para Llevar';
  return 'Delivery';
}

export function getPaymentLabel(method: PaymentMethod): string {
  if (method === 'qr') return 'Pago QR Simple';
  if (method === 'efectivo') return 'Efectivo (Bs.)';
  return 'Tarjeta / POS';
}

export function getStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'nuevo':
      return 'Nuevo';
    case 'preparando':
      return 'En cocina';
    case 'listo':
      return 'Listo';
    case 'entregado':
      return 'Entregado';
    case 'cancelado':
      return 'Cancelado';
  }
}

export function buildWhatsAppOrderMessage(
  order: OrderRecord,
  tenant: TenantConfig
): string {
  const lines: string[] = [
    `*NUEVO PEDIDO — ${tenant.name}*`,
    `Folio: *#${order.folio}*`,
    `Cliente: *${order.customerName}*`,
  ];
  if (order.customerPhone) lines.push(`Celular: ${order.customerPhone}`);
  lines.push(`Modalidad: *${getModalityLabel(order)}*`);
  if (order.modality === 'llevar' && order.pickupTime) {
    lines.push(`Hora de recojo: ${order.pickupTime}`);
  }
  if (order.deliveryAddress) {
    lines.push(`Dirección / Ref.: ${order.deliveryAddress}`);
  }
  const effectiveMapUrl = isSafeHttpUrl(order.deliveryMapLink)
    ? order.deliveryMapLink!.trim()
    : order.deliveryCoords
    ? buildGoogleMapsLink(order.deliveryCoords.lat, order.deliveryCoords.lng)
    : '';
  if (effectiveMapUrl) {
    lines.push(`Ubicación GPS / Mapa: ${effectiveMapUrl}`);
  }
  lines.push(
    `Origen: *${
      order.orderSource === 'caja'
        ? 'Mostrador / Caja POS'
        : order.orderSource === 'mesero'
        ? 'Salón / Comandero Mesero'
        : 'Pedido Online Web / QR'
    }*`
  );
  lines.push(`Pago: *${getPaymentLabel(order.paymentMethod)}*`);
  if (order.orderSource !== 'caja') {
    if (order.paymentMethod === 'qr') {
      lines.push(
        order.paymentReceiptUrl
          ? 'Comprobante QR: Adjunto en sistema (envío copia por este chat a Caja)'
          : 'Comprobante QR: *Enviar captura del comprobante aquí para verificación en Caja*'
      );
    } else {
      lines.push(
        `Estado en Caja: *${
          order.paymentStatus === 'verificado' ? 'Pago Verificado' : 'Pago registrado (pendiente al entregar)'
        }*`
      );
    }
  }
  lines.push('--------------------------------');
  lines.push('*DETALLE DEL PEDIDO:*');

  order.items.forEach((item) => {
    lines.push(
      `• *${item.qty}x ${item.title}* (${formatBs(item.unitPriceBs * item.qty)})`
    );
    const c = item.customization;
    if (c.cut) lines.push(`   - Presa: ${c.cut}`);
    if (c.preparation) lines.push(`   - Sabor: ${c.preparation}`);
    if (c.side) lines.push(`   - Guarnición: ${c.side}`);
    if (c.sauces.length > 0) lines.push(`   - Salsas: ${c.sauces.join(', ')}`);
    if (c.extraIds.length > 0) {
      const names = c.extraIds
        .map((id) => EXTRA_OPTIONS.find((e) => e.id === id)?.label)
        .filter(Boolean);
      if (names.length > 0) lines.push(`   - Extras: ${names.join(', ')}`);
    }
    if (c.note) lines.push(`   - Nota: _${c.note}_`);
  });

  lines.push('--------------------------------');
  if (order.discountBs > 0) {
    lines.push(`Subtotal: ${formatBs(order.subtotalBs)}`);
    lines.push(`Descuento Promo: -${formatBs(order.discountBs)}`);
  }
  if (order.deliveryFeeBs && order.deliveryFeeBs > 0) {
    lines.push(`Envío Delivery: ${formatBs(order.deliveryFeeBs)}`);
  }
  lines.push(`*TOTAL: ${formatBs(order.totalBs)}*`);
  if (order.generalNote) lines.push(`Nota general: ${order.generalNote}`);
  lines.push('_Enviado directo a Cocina y registrado en Caja POS_');
  return lines.join('\n');
}

export function buildWhatsAppUrl(order: OrderRecord, tenant: TenantConfig): string {
  const digits = `${tenant.countryPrefix}${tenant.whatsappLocal}`.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(
    buildWhatsAppOrderMessage(order, tenant)
  )}`;
}

// Alerta sonora Web Audio API para el Monitor de Comandas (KDS)
export function playKitchenChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.12, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.34);
    });
  } catch {
    // noop
  }
}

// Escape HTML seguro para impresión de comanda térmica
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Imprimir ticket/comanda térmica (80mm / 58mm) lista para cocina
export function printThermalTicket(order: OrderRecord, tenant: TenantConfig): void {
  const win = window.open('', '_blank', 'width=360,height=640');
  if (!win) return;
  const dateStr = new Date(order.createdAt).toLocaleString('es-BO');
  const mapUrl = isSafeHttpUrl(order.deliveryMapLink)
    ? order.deliveryMapLink!
    : order.deliveryCoords
    ? buildGoogleMapsLink(order.deliveryCoords.lat, order.deliveryCoords.lng)
    : '';

  const itemsHtml = order.items
    .map((item) => {
      const c = item.customization;
      const details = [
        c.cut ? `Presa: ${c.cut}` : '',
        c.preparation ? `Sabor: ${c.preparation}` : '',
        c.side ? `Guarn.: ${c.side}` : '',
        c.sauces.length ? `Salsas: ${c.sauces.join(', ')}` : '',
        c.extraIds.length
          ? `Extras: ${c.extraIds
              .map((id) => EXTRA_OPTIONS.find((e) => e.id === id)?.label)
              .filter(Boolean)
              .join(', ')}`
          : '',
        c.note ? `NOTA: ${c.note}` : '',
      ]
        .filter(Boolean)
        .map((d) => `<div style="font-size:11px;margin-left:10px;">- ${escapeHtml(d)}</div>`)
        .join('');

      return `<div style="margin:6px 0;border-bottom:1px dashed #ccc;padding-bottom:4px;">
        <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:13px;">
          <span>${item.qty}x ${escapeHtml(item.title)}</span>
          <span>${formatBs(item.unitPriceBs * item.qty)}</span>
        </div>
        ${details}
      </div>`;
    })
    .join('');

  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Comanda #${escapeHtml(order.folio)}</title>
  <style>
    body { font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 10px; color: #111; }
    h2, p { margin: 2px 0; text-align: center; }
    hr { border: none; border-top: 1px dashed #111; margin: 8px 0; }
    .row { display:flex; justify-content:space-between; font-size:12px; }
    .total { font-size:16px; font-weight:bold; margin-top:4px; }
    @media print { button { display:none; } }
  </style></head><body>
    <h2>${escapeHtml(tenant.name)}</h2>
    <p style="font-size:12px;">COMANDA DE COCINA</p>
    <p style="font-size:18px;font-weight:bold;">#${escapeHtml(order.folio)}</p>
    <p style="font-size:11px;">${escapeHtml(dateStr)}</p>
    <hr />
    <div style="font-size:12px;">
      <div><strong>Modalidad:</strong> ${escapeHtml(getModalityLabel(order))}</div>
      ${order.pickupTime ? `<div><strong>Recojo:</strong> ${escapeHtml(order.pickupTime)}</div>` : ''}
      <div><strong>Cliente:</strong> ${escapeHtml(order.customerName)}</div>
      ${order.customerPhone ? `<div><strong>Cel:</strong> ${escapeHtml(order.customerPhone)}</div>` : ''}
      ${order.deliveryAddress ? `<div><strong>Dir:</strong> ${escapeHtml(order.deliveryAddress)}</div>` : ''}
      ${mapUrl ? `<div style="word-break:break-all;"><strong>Mapa:</strong> ${escapeHtml(mapUrl)}</div>` : ''}
      <div><strong>Origen:</strong> ${
        order.orderSource === 'caja'
          ? 'CAJA POS'
          : order.orderSource === 'mesero'
          ? 'MESERO SALÓN'
          : 'PEDIDO WEB / QR'
      }</div>
      <div><strong>Pago:</strong> ${escapeHtml(getPaymentLabel(order.paymentMethod))} (${order.paymentStatus === 'verificado' || order.orderSource === 'caja' ? 'PAGADO ✓' : 'PENDIENTE CAJA'})</div>
      ${order.cashReceivedBs ? `<div><strong>Recibido:</strong> ${formatBs(order.cashReceivedBs)} | <strong>Cambio:</strong> ${formatBs(order.cashChangeBs ?? 0)}</div>` : ''}
    </div>
    <hr />
    ${itemsHtml}
    ${order.generalNote ? `<div style="font-size:12px;font-weight:bold;margin:6px 0;">NOTA: ${escapeHtml(order.generalNote)}</div>` : ''}
    <div class="row"><span>Subtotal:</span><span>${formatBs(order.subtotalBs)}</span></div>
    ${order.discountBs > 0 ? `<div class="row"><span>Descuento:</span><span>-${formatBs(order.discountBs)}</span></div>` : ''}
    ${order.deliveryFeeBs && order.deliveryFeeBs > 0 ? `<div class="row"><span>Delivery:</span><span>${formatBs(order.deliveryFeeBs)}</span></div>` : ''}
    <div class="row total"><span>TOTAL:</span><span>${formatBs(order.totalBs)}</span></div>
    <hr />
    <p style="font-size:10px;">WhatsApp: +${escapeHtml(tenant.countryPrefix)} ${escapeHtml(tenant.whatsappLocal)}</p>
    <button onclick="window.print()" style="width:100%;padding:8px;margin-top:10px;font-weight:bold;">Imprimir Comanda</button>
  </body></html>`);
  win.document.close();
}

// Exportar arqueo / reporte diario de ventas a CSV (compatible Excel)
export function exportOrdersCsv(orders: OrderRecord[], tenant: TenantConfig): void {
  const header = [
    'Folio',
    'Fecha',
    'Estado',
    'Modalidad',
    'Cliente',
    'Celular',
    'Direccion',
    'Link_Mapa',
    'Pago',
    'Subtotal_Bs',
    'Descuento_Bs',
    'Delivery_Bs',
    'Total_Bs',
    'Productos',
  ];

  const rows = orders.map((o) => {
    const mapUrl = isSafeHttpUrl(o.deliveryMapLink)
      ? o.deliveryMapLink!
      : o.deliveryCoords
      ? buildGoogleMapsLink(o.deliveryCoords.lat, o.deliveryCoords.lng)
      : '';
    const prods = o.items.map((i) => `${i.qty}x ${i.title}`).join(' | ');
    return [
      o.folio,
      new Date(o.createdAt).toLocaleString('es-BO'),
      getStatusLabel(o.status),
      getModalityLabel(o),
      o.customerName,
      o.customerPhone,
      o.deliveryAddress ?? '',
      mapUrl,
      getPaymentLabel(o.paymentMethod),
      o.subtotalBs.toFixed(2),
      o.discountBs.toFixed(2),
      (o.deliveryFeeBs ?? 0).toFixed(2),
      o.totalBs.toFixed(2),
      prods,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(',');
  });

  const csv = `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ventas-${tenant.slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}


// ---------- AUTENTICACIÓN POR NEGOCIO (USUARIO Y CONTRASEÑA) ----------
export function authenticateBusiness(
  usernameInput: string,
  passwordInput: string
): { ok: true; tenant: TenantConfig } | { ok: false; error: string } {
  const cleanUser = usernameInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();
  if (!cleanUser || !cleanPass) {
    return { ok: false, error: 'Ingresa tu usuario y contraseña del negocio.' };
  }

  const tenants = loadTenants();
  const found = tenants.find(
    (t) =>
      t.ownerUsername.toLowerCase() === cleanUser ||
      t.slug.toLowerCase() === cleanUser
  );

  if (!found || found.ownerPassword !== cleanPass) {
    return {
      ok: false,
      error: 'Usuario o contraseña incorrectos. Verifica los datos de tu pollería.',
    };
  }

  const session: BusinessSession = {
    tenantSlug: found.slug,
    username: found.ownerUsername,
    loginAt: Date.now(),
  };
  saveBusinessSession(session);
  return { ok: true, tenant: found };
}

export function loadBusinessSession(): BusinessSession | null {
  try {
    const raw = sessionStorage.getItem(BUSINESS_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BusinessSession;
    if (!parsed?.tenantSlug) return null;
    const exists = loadTenants().some((t) => t.slug === parsed.tenantSlug);
    return exists ? parsed : null;
  } catch {
    return null;
  }
}

export function saveBusinessSession(session: BusinessSession): void {
  try {
    sessionStorage.setItem(BUSINESS_SESSION_KEY, JSON.stringify(session));
  } catch {
    // noop
  }
}

export function clearBusinessSession(): void {
  try {
    sessionStorage.removeItem(BUSINESS_SESSION_KEY);
  } catch {
    // noop
  }
}

// Marcar / desmarcar líneas individuales de una comanda en cocina
export function toggleOrderLineCheck(
  slug: string,
  orderId: string,
  lineId: string
): OrderRecord[] {
  const current = loadTenantOrders(slug);
  const updated = current.map((ord) => {
    if (ord.id !== orderId) return ord;
    const prev = ord.checkedLineIds ?? [];
    const nextChecked = prev.includes(lineId)
      ? prev.filter((id) => id !== lineId)
      : [...prev, lineId];
    return { ...ord, checkedLineIds: nextChecked, updatedAt: Date.now() };
  });
  saveTenantOrders(slug, updated, 'line_checked');
  return updated;
}

// Confirmar / verificar pago desde Caja (sincroniza sello verde en Cocina y Cliente)
export function updateOrderPaymentStatus(
  slug: string,
  orderId: string,
  nextPaymentStatus: PaymentStatus
): OrderRecord[] {
  const current = loadTenantOrders(slug);
  const updated = current.map((ord) =>
    ord.id === orderId
      ? { ...ord, paymentStatus: nextPaymentStatus, updatedAt: Date.now() }
      : ord
  );
  saveTenantOrders(slug, updated, 'payment_verified');
  return updated;
}

// ---------- ENRUTAMIENTO EN 3 SECCIONES: CLIENTES (/), CAJA (/caja), COCINA (/cocina) Y ADMIN (/panel) ----------
const BUSINESS_PATHS = new Set([
  'panel',
  'negocios',
  'negocio',
  'admin',
  'cocina',
  'kds',
  'comandas',
  'caja',
  'cajas',
  'pos',
  'mesero',
  'meseros',
  'salon',
]);

export function getRouteView(): AppRouteView {
  if (typeof window === 'undefined') return 'customer';
  const seg = window.location.pathname.split('/').filter(Boolean)[0]?.toLowerCase() ?? '';
  const params = new URLSearchParams(window.location.search);
  const vista = (params.get('vista') || params.get('estacion') || '').toLowerCase();

  if (seg === 'mesero' || seg === 'meseros' || seg === 'salon' || vista === 'mesero') {
    return 'mesero';
  }
  if (seg === 'caja' || seg === 'cajas' || seg === 'pos' || vista === 'caja') {
    return 'caja';
  }
  if (seg === 'cocina' || seg === 'kds' || seg === 'comandas' || vista === 'cocina') {
    return 'cocina';
  }
  if (
    BUSINESS_PATHS.has(seg) ||
    params.get('portal') === 'negocio' ||
    vista === 'panel'
  ) {
    return 'panel';
  }
  return 'customer';
}

export function isBusinessPortalUrl(): boolean {
  return getRouteView() !== 'customer';
}

export function navigateApp(path: string): void {
  if (typeof window === 'undefined') return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- MESAS EN VIVO Y RESERVAS POR DÍA / HORA (POR NEGOCIO) ----------
export function getLocalTodayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateHuman(dateISO: string): string {
  const today = getLocalTodayISO(0);
  const tomorrow = getLocalTodayISO(1);
  if (dateISO === today) return `Hoy (${dateISO})`;
  if (dateISO === tomorrow) return `Mañana (${dateISO})`;
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-BO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

const SHOWROOM_PRESET_SPOTS: Array<{
  num: number;
  xPct: number;
  yPct: number;
  shape: TableShape;
  capacity: number;
  zone: TableZone;
}> = [
  { num: 1, xPct: 17, yPct: 31, shape: 'round', capacity: 2, zone: 'Salón Principal' },
  { num: 2, xPct: 38, yPct: 31, shape: 'square', capacity: 4, zone: 'Salón Principal' },
  { num: 5, xPct: 61, yPct: 31, shape: 'square', capacity: 4, zone: 'Ventana / Terraza' },
  { num: 6, xPct: 83, yPct: 31, shape: 'round', capacity: 4, zone: 'Ventana / Terraza' },
  { num: 3, xPct: 17, yPct: 55, shape: 'round', capacity: 2, zone: 'Salón Principal' },
  { num: 4, xPct: 38, yPct: 55, shape: 'square', capacity: 4, zone: 'Salón Principal' },
  { num: 7, xPct: 61, yPct: 55, shape: 'square', capacity: 4, zone: 'Ventana / Terraza' },
  { num: 8, xPct: 83, yPct: 55, shape: 'round', capacity: 4, zone: 'Ventana / Terraza' },
  { num: 9, xPct: 20, yPct: 79, shape: 'rect', capacity: 6, zone: 'Zona Familiar' },
  { num: 10, xPct: 45, yPct: 79, shape: 'rect', capacity: 8, zone: 'Zona Familiar' },
  { num: 11, xPct: 68, yPct: 79, shape: 'rect', capacity: 6, zone: 'Zona Familiar' },
  { num: 12, xPct: 85, yPct: 79, shape: 'square', capacity: 4, zone: 'Ventana / Terraza' },
];

function defaultTableBlueprint(num: number): Omit<RestaurantTable, 'enabled' | 'manualState'> {
  const preset = SHOWROOM_PRESET_SPOTS.find((p) => p.num === num);
  if (preset) {
    return {
      number: num,
      label: `Mesa #${num}`,
      capacity: preset.capacity,
      zone: preset.zone,
      xPct: preset.xPct,
      yPct: preset.yPct,
      shape: preset.shape,
      rotation: 0,
    };
  }
  const col = (num - 1) % 4;
  const row = Math.floor((num - 1) / 4) % 3;
  const capacity = num % 3 === 0 ? 6 : 4;
  const shape: TableShape = capacity >= 6 ? 'rect' : num % 2 === 0 ? 'square' : 'round';
  const zone: TableZone =
    col >= 2 ? 'Ventana / Terraza' : row === 2 ? 'Zona Familiar' : 'Salón Principal';
  return {
    number: num,
    label: `Mesa #${num}`,
    capacity,
    zone,
    xPct: Math.min(86, 18 + col * 22),
    yPct: Math.min(83, 32 + row * 23),
    shape,
    rotation: 0,
  };
}

function buildSeedTables(tableCount: number): RestaurantTable[] {
  return Array.from({ length: Math.max(1, tableCount) }, (_, idx) => {
    const bp = defaultTableBlueprint(idx + 1);
    return {
      ...bp,
      enabled: true,
      manualState: 'auto',
    };
  });
}

export function loadTenantTables(slug: string, tableCount = 12): RestaurantTable[] {
  const targetCount = Math.max(1, tableCount);
  try {
    const key = `${TABLES_KEY_PREFIX}${slug}`;
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seeded = buildSeedTables(targetCount);
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<RestaurantTable>[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return buildSeedTables(targetCount);
    }
    // Respetar mesas añadidas/quitadas/movidas en el Showroom y completar coordenadas faltantes
    return parsed
      .filter((t): t is Partial<RestaurantTable> & { number: number } =>
        typeof t?.number === 'number'
      )
      .map((t): RestaurantTable => {
        const bp = defaultTableBlueprint(t.number);
        return {
          number: t.number,
          label: t.label || bp.label,
          capacity: typeof t.capacity === 'number' ? t.capacity : bp.capacity,
          zone: t.zone || bp.zone,
          enabled: t.enabled !== false,
          manualState: t.manualState || 'auto',
          xPct: typeof t.xPct === 'number' ? t.xPct : bp.xPct,
          yPct: typeof t.yPct === 'number' ? t.yPct : bp.yPct,
          shape: t.shape || bp.shape,
          rotation: t.rotation === 90 ? 90 : 0,
        };
      })
      .sort((a, b) => a.number - b.number);
  } catch {
    return buildSeedTables(targetCount);
  }
}

export function saveTenantTables(slug: string, tables: RestaurantTable[]): void {
  try {
    localStorage.setItem(`${TABLES_KEY_PREFIX}${slug}`, JSON.stringify(tables));
    broadcast('tables_updated', slug);
  } catch {
    // noop
  }
}

export function toggleTenantTableEnabled(
  slug: string,
  tableNumber: number,
  tableCount = 12
): RestaurantTable[] {
  const current = loadTenantTables(slug, tableCount);
  const next = current.map((t) =>
    t.number === tableNumber ? { ...t, enabled: !t.enabled } : t
  );
  saveTenantTables(slug, next);
  return next;
}

export function updateTenantTableConfig(
  slug: string,
  tableNumber: number,
  patch: Partial<
    Pick<
      RestaurantTable,
      'capacity' | 'zone' | 'enabled' | 'manualState' | 'xPct' | 'yPct' | 'shape' | 'rotation'
    >
  >,
  tableCount = 12
): RestaurantTable[] {
  const current = loadTenantTables(slug, tableCount);
  const next = current.map((t) => (t.number === tableNumber ? { ...t, ...patch } : t));
  saveTenantTables(slug, next);
  return next;
}

export function moveTenantShowroomTable(
  slug: string,
  tableNumber: number,
  xPct: number,
  yPct: number
): RestaurantTable[] {
  const clampedX = Math.round(Math.min(89, Math.max(11, xPct)) * 10) / 10;
  const clampedY = Math.round(Math.min(84, Math.max(24, yPct)) * 10) / 10;
  return updateTenantTableConfig(slug, tableNumber, {
    xPct: clampedX,
    yPct: clampedY,
  });
}

export function addTenantShowroomTable(
  slug: string,
  opts?: { shape?: TableShape; capacity?: number; zone?: TableZone }
): { tables: RestaurantTable[]; created: RestaurantTable } {
  const current = loadTenantTables(slug);
  const usedNums = new Set(current.map((t) => t.number));
  let nextNum = 1;
  while (usedNums.has(nextNum)) nextNum++;

  // Buscar un punto libre en el salón para que la nueva mesa sea inmediatamente visible
  const candidateSpots = [
    { x: 50, y: 43 },
    { x: 28, y: 43 },
    { x: 72, y: 43 },
    { x: 50, y: 66 },
    { x: 28, y: 66 },
    { x: 72, y: 66 },
    { x: 52, y: 31 },
    { x: 52, y: 55 },
  ];
  let bestSpot = { x: 50, y: 45 };
  let bestMinDist = -1;
  for (const spot of candidateSpots) {
    const minDist = current.reduce((min, t) => {
      const d = Math.hypot(t.xPct - spot.x, t.yPct - spot.y);
      return Math.min(min, d);
    }, 999);
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      bestSpot = spot;
    }
  }

  const cap = opts?.capacity ?? 4;
  const shape: TableShape =
    opts?.shape ?? (cap >= 6 ? 'rect' : cap <= 2 ? 'round' : 'square');
  const created: RestaurantTable = {
    number: nextNum,
    label: `Mesa #${nextNum}`,
    capacity: cap,
    zone: opts?.zone ?? 'Salón Principal',
    enabled: true,
    manualState: 'auto',
    xPct: bestSpot.x,
    yPct: bestSpot.y,
    shape,
    rotation: 0,
  };

  const next = [...current, created].sort((a, b) => a.number - b.number);
  saveTenantTables(slug, next);
  return { tables: next, created };
}

export function removeTenantShowroomTable(
  slug: string,
  tableNumber: number
): RestaurantTable[] {
  const current = loadTenantTables(slug);
  if (current.length <= 1) return current;
  const next = current.filter((t) => t.number !== tableNumber);
  saveTenantTables(slug, next);
  return next;
}

export function resetTenantShowroomLayout(
  slug: string,
  tableCount = 12
): RestaurantTable[] {
  const seeded = buildSeedTables(tableCount);
  saveTenantTables(slug, seeded);
  return seeded;
}

function buildSeedReservations(slug: string): TableReservation[] {
  const today = getLocalTodayISO(0);
  return [
    {
      id: `${slug}-res-1`,
      code: 'RES-201',
      tenantSlug: slug,
      tableNumber: 6,
      dateISO: today,
      timeSlot: '20:00',
      guests: 4,
      customerName: 'Familia Mendoza',
      customerPhone: '71294810',
      note: 'Mesa junto a la ventana',
      status: 'confirmada',
      createdAt: Date.now() - 45 * 60 * 1000,
    },
    {
      id: `${slug}-res-2`,
      code: 'RES-202',
      tenantSlug: slug,
      tableNumber: 10,
      dateISO: today,
      timeSlot: '20:30',
      guests: 6,
      customerName: 'Andrea Suárez',
      customerPhone: '76482910',
      note: 'Cena cumpleaños familiar',
      status: 'confirmada',
      createdAt: Date.now() - 20 * 60 * 1000,
    },
  ];
}

export function loadTenantReservations(slug: string): TableReservation[] {
  try {
    const key = `${RESERVATIONS_KEY_PREFIX}${slug}`;
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seeded = buildSeedReservations(slug);
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as TableReservation[];
    return Array.isArray(parsed) ? parsed : buildSeedReservations(slug);
  } catch {
    return buildSeedReservations(slug);
  }
}

export function saveTenantReservations(
  slug: string,
  reservations: TableReservation[],
  eventType = 'reservations_updated'
): void {
  try {
    localStorage.setItem(
      `${RESERVATIONS_KEY_PREFIX}${slug}`,
      JSON.stringify(reservations)
    );
    broadcast(eventType, slug);
  } catch {
    // noop
  }
}

export function loadLastReservationId(slug: string): string | null {
  try {
    return localStorage.getItem(`${LAST_RESERVATION_KEY_PREFIX}${slug}`);
  } catch {
    return null;
  }
}

export function saveLastReservationId(slug: string, resId: string | null): void {
  try {
    if (resId) {
      localStorage.setItem(`${LAST_RESERVATION_KEY_PREFIX}${slug}`, resId);
    } else {
      localStorage.removeItem(`${LAST_RESERVATION_KEY_PREFIX}${slug}`);
    }
  } catch {
    // noop
  }
}

function parseTimeMinutes(slot: string): number {
  const [h, m] = slot.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

// Verifica si una mesa está libre para reservar en una fecha y hora (ventana de 90 min por turno)
export function findConflictingReservation(
  tableNumber: number,
  dateISO: string,
  timeSlot: string,
  reservations: TableReservation[]
): TableReservation | null {
  const targetMins = parseTimeMinutes(timeSlot);
  return (
    reservations.find((r) => {
      if (r.tableNumber !== tableNumber || r.dateISO !== dateISO) return false;
      if (r.status === 'cancelada' || r.status === 'completada') return false;
      const diff = Math.abs(parseTimeMinutes(r.timeSlot) - targetMins);
      return diff < 90;
    }) ?? null
  );
}

// ---------- LLAMADOS DE MESA AL MESERO Y CIERRE DE CUENTA EN SALÓN ----------
export function loadTenantTableCalls(slug: string): TableServiceCall[] {
  try {
    const raw = localStorage.getItem(`${TABLE_CALLS_KEY_PREFIX}${slug}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TableServiceCall[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTenantTableCalls(
  slug: string,
  calls: TableServiceCall[],
  eventType = 'table_calls_updated'
): void {
  try {
    localStorage.setItem(`${TABLE_CALLS_KEY_PREFIX}${slug}`, JSON.stringify(calls));
    broadcast(eventType, slug);
  } catch {
    // noop
  }
}

export function createTableServiceCall(
  slug: string,
  tableNumber: number,
  reason: TableCallReason
): TableServiceCall {
  const label =
    reason === 'cuenta'
      ? 'Solicita la Cuenta en Mesa'
      : reason === 'llajua_servilletas'
      ? 'Solicita Llajua / Salsas / Servilletas'
      : 'Llama al Mesero en Mesa';
  const current = loadTenantTableCalls(slug);
  // Evitar duplicar el mismo llamado activo en la misma mesa
  const existing = current.find(
    (c) => !c.resolved && c.tableNumber === tableNumber && c.reason === reason
  );
  if (existing) {
    broadcast('new_table_call', slug);
    return existing;
  }
  const created: TableServiceCall = {
    id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    tableNumber,
    reason,
    label,
    createdAt: Date.now(),
    resolved: false,
  };
  saveTenantTableCalls(slug, [created, ...current], 'new_table_call');
  return created;
}

export function resolveTableServiceCall(
  slug: string,
  callId: string
): TableServiceCall[] {
  const current = loadTenantTableCalls(slug);
  const next = current.map((c) => (c.id === callId ? { ...c, resolved: true } : c));
  saveTenantTableCalls(slug, next, 'table_call_resolved');
  return next;
}

// Cobrar cuenta acumulada de una mesa y liberarla en vivo en el Showroom
export function settleAndReleaseTable(
  slug: string,
  tableNumber: number,
  paymentMethod?: PaymentMethod
): void {
  const now = Date.now();
  const orders = loadTenantOrders(slug);
  const nextOrders = orders.map((ord) => {
    if (
      ord.modality === 'mesa' &&
      ord.tableNumber === tableNumber &&
      ord.status !== 'cancelado' &&
      !ord.tableClosed
    ) {
      return {
        ...ord,
        paymentMethod: paymentMethod ?? ord.paymentMethod,
        paymentStatus: 'verificado' as PaymentStatus,
        status: 'entregado' as OrderStatus,
        tableClosed: true,
        updatedAt: now,
      };
    }
    return ord;
  });
  saveTenantOrders(slug, nextOrders, 'table_settled');

  // Cerrar reservas sentadas en esa mesa
  const reservations = loadTenantReservations(slug);
  const today = getLocalTodayISO(0);
  const nextRes = reservations.map((r) =>
    r.tableNumber === tableNumber && r.dateISO === today && r.status === 'en_mesa'
      ? { ...r, status: 'completada' as ReservationStatus }
      : r
  );
  saveTenantReservations(slug, nextRes);

  // Resolver llamados activos de esa mesa
  const calls = loadTenantTableCalls(slug);
  if (calls.some((c) => !c.resolved && c.tableNumber === tableNumber)) {
    saveTenantTableCalls(
      slug,
      calls.map((c) =>
        c.tableNumber === tableNumber ? { ...c, resolved: true } : c
      )
    );
  }

  // Quitar ocupación manual
  updateTenantTableConfig(slug, tableNumber, { manualState: 'auto' });
}

// Calcula el estado EN VIVO actual de cada mesa del restaurante
export interface ComputedTableLiveInfo {
  table: RestaurantTable;
  liveState: LiveTableState;
  activeOrder: OrderRecord | null;
  openTableOrders: OrderRecord[];
  readyToServeOrders: OrderRecord[];
  tableBillTotalBs: number;
  unpaidTotalBs: number;
  pendingCalls: TableServiceCall[];
  activeSeatedReservation: TableReservation | null;
  nextTodayReservation: TableReservation | null;
}

export function computeLiveTablesOverview(
  tables: RestaurantTable[],
  orders: OrderRecord[],
  reservations: TableReservation[],
  tableCalls: TableServiceCall[] = []
): ComputedTableLiveInfo[] {
  const today = getLocalTodayISO(0);

  return tables.map((table) => {
    // Una orden mantiene la mesa abierta mientras está en cocina/lista, O si ya fue servida pero aún no se cerró/cobró la mesa
    const openTableOrders = orders.filter(
      (o) =>
        o.modality === 'mesa' &&
        o.tableNumber === table.number &&
        o.status !== 'cancelado' &&
        !o.tableClosed &&
        (o.status === 'nuevo' ||
          o.status === 'preparando' ||
          o.status === 'listo' ||
          (o.status === 'entregado' && o.paymentStatus !== 'verificado'))
    );

    const activeOrder = openTableOrders[0] ?? null;
    const readyToServeOrders = openTableOrders.filter((o) => o.status === 'listo');
    const tableBillTotalBs = openTableOrders.reduce((s, o) => s + o.totalBs, 0);
    const unpaidTotalBs = openTableOrders
      .filter((o) => o.paymentStatus !== 'verificado')
      .reduce((s, o) => s + o.totalBs, 0);

    const pendingCalls = tableCalls.filter(
      (c) => !c.resolved && c.tableNumber === table.number
    );

    const activeSeatedReservation =
      reservations.find(
        (r) =>
          r.tableNumber === table.number &&
          r.dateISO === today &&
          r.status === 'en_mesa'
      ) ?? null;

    const nextTodayReservation =
      reservations
        .filter(
          (r) =>
            r.tableNumber === table.number &&
            r.dateISO === today &&
            r.status === 'confirmada'
        )
        .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))[0] ?? null;

    let liveState: LiveTableState = 'libre';
    if (!table.enabled) {
      liveState = 'deshabilitada';
    } else if (
      openTableOrders.length > 0 ||
      activeSeatedReservation ||
      table.manualState === 'ocupada'
    ) {
      liveState = 'ocupada';
    } else if (nextTodayReservation) {
      liveState = 'reservada';
    }

    return {
      table,
      liveState,
      activeOrder,
      openTableOrders,
      readyToServeOrders,
      tableBillTotalBs,
      unpaidTotalBs,
      pendingCalls,
      activeSeatedReservation,
      nextTodayReservation,
    };
  });
}

export function createTableReservation(
  slug: string,
  payload: Omit<TableReservation, 'id' | 'code' | 'tenantSlug' | 'status' | 'createdAt'>
): TableReservation {
  const current = loadTenantReservations(slug);
  const nextNum = 201 + current.length;
  const record: TableReservation = {
    ...payload,
    id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: `RES-${nextNum}`,
    tenantSlug: slug,
    status: 'confirmada',
    createdAt: Date.now(),
  };
  saveTenantReservations(slug, [record, ...current], 'new_reservation');
  return record;
}

export function updateReservationStatus(
  slug: string,
  reservationId: string,
  nextStatus: ReservationStatus
): TableReservation[] {
  const current = loadTenantReservations(slug);
  const updated = current.map((r) =>
    r.id === reservationId ? { ...r, status: nextStatus } : r
  );
  saveTenantReservations(slug, updated, 'reservation_status_changed');
  return updated;
}

export function buildReservationWhatsAppMessage(
  res: TableReservation,
  tenant: TenantConfig
): string {
  const lines = [
    `*RESERVA DE MESA — ${tenant.name}*`,
    `Código: *#${res.code}*`,
    `Mesa elegida: *Mesa #${res.tableNumber}*`,
    `Fecha: *${formatDateHuman(res.dateISO)}*`,
    `Hora: *${res.timeSlot} hrs*`,
    `Personas: *${res.guests} personas*`,
    `Cliente: *${res.customerName}*`,
  ];
  if (res.customerPhone) lines.push(`Celular: ${res.customerPhone}`);
  if (res.note) lines.push(`Nota: _${res.note}_`);
  lines.push('_Reserva registrada en vivo en el Mapa de Mesas del local_');
  return lines.join('\n');
}

export function buildReservationWhatsAppUrl(
  res: TableReservation,
  tenant: TenantConfig
): string {
  const digits = `${tenant.countryPrefix}${tenant.whatsappLocal}`.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(
    buildReservationWhatsAppMessage(res, tenant)
  )}`;
}
