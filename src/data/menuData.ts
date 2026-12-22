export type CategoryId =
  | 'all'
  | 'buckets'
  | 'burgers'
  | 'snacks'
  | 'sides'
  | 'drinks'
  | 'desserts';

export interface CategoryItem {
  id: CategoryId;
  label: string;
  image: string;
}

export interface ExtraOption {
  id: string;
  label: string;
  priceBs: number;
}

export interface ProductItem {
  id: string;
  title: string;
  subtitle: string;
  portions: string;
  prepTime: string;
  priceBs: number;
  badge?: {
    text: string;
    tone: 'crimson' | 'amber';
  };
  category: CategoryId;
  secondaryCategories?: CategoryId[];
  image: string;
  spicy?: boolean;
  hasChickenCuts?: boolean;
  allowCustomization?: boolean;
  available?: boolean;
  hidden?: boolean;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  lines: [string, string, string];
  subline1: string;
  subline2: string;
  ctaText: string;
  targetProductId: string;
  image: string;
}

export interface PromoBannerConfig {
  enabled: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  discountPct: number;
  ctaLabel: string;
  targetProductId: string;
  image: string;
}

export interface TenantConfig {
  id: string;
  slug: string;
  name: string;
  badgeLabel: string;
  slogan: string;
  greeting: string;
  logoUrl?: string;
  primaryColor: string;
  whatsappLocal: string;
  countryPrefix: string;
  paymentQrUrl?: string;
  paymentBankLabel: string;
  deliveryFeeBs: number;
  tableCount: number;
  isOpen: boolean;
  ownerUsername: string;
  ownerPassword: string;
  masterPin: string;
  promo: PromoBannerConfig;
}

export const PICKUP_TIME_OPTIONS = [
  'Lo antes posible (~15 min)',
  'En 20 minutos',
  'En 30 minutos',
  'En 45 minutos',
  'En 1 hora',
] as const;

export const CHICKEN_CUTS = [
  'Mixto (Pecho y Pierna)',
  'Pecho',
  'Pierna',
  'Entrepierna',
  'Ala Crocante',
] as const;

export const PREPARATION_STYLES = [
  'Original Dorado',
  'Picante Crocante',
  'Mitad y Mitad',
] as const;

export const SIDE_CHOICES = [
  'Papas Fritas Clásicas',
  'Papas + Arroz con Queso',
  'Papas + Plátano Frito',
  'Ensalada Fresca',
] as const;

export const SAUCE_CHOICES = [
  'Llajua Casera',
  'Mayonesa',
  'Salsa Golf',
  'Mayonesa de Ajo',
  'Mostaza Miel',
] as const;

export const EXTRA_OPTIONS: ExtraOption[] = [
  { id: 'extra-llajua', label: 'Llajua Casera Extra', priceBs: 3 },
  { id: 'extra-mayo', label: 'Mayonesa / Ajo Extra', priceBs: 3 },
  { id: 'extra-gaseosa', label: 'Gaseosa Personal 500ml', priceBs: 8 },
  { id: 'extra-queso', label: 'Queso Cheddar Fundido', priceBs: 8 },
  { id: 'extra-papas', label: 'Porción Extra de Papas', priceBs: 12 },
  { id: 'extra-presa', label: 'Presa Extra de Pollo', priceBs: 16 },
];

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: 'all', label: 'Todo', image: '/images/combo-bucket.jpg' },
  { id: 'buckets', label: 'Cubetas', image: '/images/combo-bucket.jpg' },
  { id: 'burgers', label: 'Hamburguesas', image: '/images/cat-burger.jpg' },
  { id: 'snacks', label: 'Snacks', image: '/images/cat-snacks.jpg' },
  { id: 'sides', label: 'Guarniciones', image: '/images/cat-fries.jpg' },
  { id: 'drinks', label: 'Bebidas', image: '/images/cat-drink.jpg' },
  { id: 'desserts', label: 'Postres', image: '/images/cat-dessert.jpg' },
];

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    eyebrow: 'TIEMPO LIMITADO',
    lines: ['CRUJIENTE.', 'JUGOSO.', 'IRRESISTIBLE.'],
    subline1: '100% Pollo Fresco del Día.',
    subline2: 'Hecho al Momento. Siempre.',
    ctaText: 'Pedir Ahora',
    targetProductId: 'cubeta-8-presas',
    image: '/images/hero-banner.jpg',
  },
  {
    id: 'slide-2',
    eyebrow: 'RECETA DE LA CASA',
    lines: ['DORADO.', 'PICANTE.', 'LEGENDARIO.'],
    subline1: 'Sazón Artesanal Exclusiva.',
    subline2: 'Servido Recién Salido.',
    ctaText: 'Pedir Ahora',
    targetProductId: 'combo-5-picante',
    image: '/images/hero-banner.jpg',
  },
  {
    id: 'slide-3',
    eyebrow: 'FAVORITO DEL MENÚ',
    lines: ['DOBLE.', 'CROCANTE.', 'SUPREMA.'],
    subline1: 'Doble Pechuga en Pan Brioche.',
    subline2: 'Con Queso Cheddar Fundido.',
    ctaText: 'Pedir Ahora',
    targetProductId: 'burger-suprema',
    image: '/images/hero-banner.jpg',
  },
  {
    id: 'slide-4',
    eyebrow: 'MENÚ QR INTELIGENTE',
    lines: ['ELIGE.', 'PERSONALIZA.', 'DISFRUTA.'],
    subline1: 'En Mesa, Para Llevar o Delivery.',
    subline2: 'Directo a Cocina y WhatsApp.',
    ctaText: 'Pedir Ahora',
    targetProductId: 'cubeta-8-presas',
    image: '/images/hero-banner.jpg',
  },
];

export const SEED_TENANTS: TenantConfig[] = [
  {
    id: 'tenant-krokante',
    slug: 'krokante',
    name: 'KROKANTE',
    badgeLabel: 'Menú QR',
    slogan: 'Crujiente de verdad, directo a tu mesa.',
    greeting: '¡Hola, Amante del Pollo!',
    primaryColor: '#d62027',
    whatsappLocal: '76264631',
    countryPrefix: '591',
    paymentBankLabel: 'QR Simple • KROKANTE Pollería S.R.L.',
    deliveryFeeBs: 10,
    tableCount: 12,
    isOpen: true,
    ownerUsername: 'krokante',
    ownerPassword: 'krokante2026',
    masterPin: '1234',
    promo: {
      enabled: true,
      eyebrow: 'OFERTA EXCLUSIVA',
      title: 'Hasta 30% DCTO',
      subtitle: 'En combos seleccionados',
      discountPct: 30,
      ctaLabel: 'Pedir Ahora',
      targetProductId: 'burger-suprema',
      image: '/images/offer-combo.jpg',
    },
  },
  {
    id: 'tenant-don-pepe',
    slug: 'polleria-don-pepe',
    name: 'DON PEPE',
    badgeLabel: 'Brasa & Broaster',
    slogan: 'Tradición familiar bien crocante desde 1998.',
    greeting: '¡Bienvenido a Pollería Don Pepe!',
    primaryColor: '#c2410c',
    whatsappLocal: '76264631',
    countryPrefix: '591',
    paymentBankLabel: 'QR Simple • Pollería Don Pepe (Titular: José Pepe)',
    deliveryFeeBs: 8,
    tableCount: 12,
    isOpen: true,
    ownerUsername: 'donpepe',
    ownerPassword: 'pepe2026',
    masterPin: '1234',
    promo: {
      enabled: true,
      eyebrow: 'PROMO DE LA SEMANA',
      title: 'Hasta 25% DCTO',
      subtitle: 'Pidiendo por el Menú QR',
      discountPct: 25,
      ctaLabel: 'Aprovechar',
      targetProductId: 'cubeta-8-presas',
      image: '/images/offer-combo.jpg',
    },
  },
];

export const SEED_PRODUCTS: ProductItem[] = [
  {
    id: 'cubeta-8-presas',
    title: 'Cubeta 8 Presas Familiar',
    subtitle: '2 Papas Grandes + 2 Salsas + 2 Bebidas',
    portions: '4-5 pers.',
    prepTime: '14 min',
    priceBs: 135,
    badge: { text: 'MÁS VENDIDO', tone: 'crimson' },
    category: 'buckets',
    secondaryCategories: ['sides', 'drinks'],
    image: '/images/combo-bucket.jpg',
    spicy: false,
    hasChickenCuts: true,
    allowCustomization: true,
    available: true,
    hidden: false,
  },
  {
    id: 'burger-suprema',
    title: 'Combo Burger Suprema',
    subtitle: 'Burger Doble Crocante + Papas + Bebida',
    portions: '1 pers.',
    prepTime: '10 min',
    priceBs: 48,
    badge: { text: 'POPULAR', tone: 'amber' },
    category: 'burgers',
    secondaryCategories: ['sides', 'drinks'],
    image: '/images/combo-burger.jpg',
    spicy: true,
    hasChickenCuts: false,
    allowCustomization: true,
    available: true,
    hidden: false,
  },
  {
    id: 'combo-5-picante',
    title: '5 Presas Picante & Dorado',
    subtitle: '5 Presas Pollo + Papas + Arroz + Bebida',
    portions: '2-3 pers.',
    prepTime: '12 min',
    priceBs: 78,
    badge: { text: 'PROMO 15%', tone: 'crimson' },
    category: 'buckets',
    secondaryCategories: ['snacks', 'sides'],
    image: '/images/combo-crispy.jpg',
    spicy: true,
    hasChickenCuts: true,
    allowCustomization: true,
    available: true,
    hidden: false,
  },
  {
    id: 'cuarto-economico',
    title: 'Cuarto Broaster Clásico',
    subtitle: '2 Presas + Papas + Arroz c/ Queso + Llajua',
    portions: '1 pers.',
    prepTime: '9 min',
    priceBs: 34,
    badge: { text: 'MÁS VENDIDO', tone: 'crimson' },
    category: 'buckets',
    image: '/images/combo-crispy.jpg',
    spicy: false,
    hasChickenCuts: true,
    allowCustomization: true,
    available: true,
    hidden: false,
  },
  {
    id: 'canasta-snacks',
    title: 'Canasta Tenders & Pipocas',
    subtitle: '6 Tiras Crocantes + Pipocas + 2 Salsas',
    portions: '2 pers.',
    prepTime: '8 min',
    priceBs: 46,
    badge: { text: 'POPULAR', tone: 'amber' },
    category: 'snacks',
    image: '/images/cat-snacks.jpg',
    spicy: true,
    hasChickenCuts: false,
    allowCustomization: true,
    available: true,
    hidden: false,
  },
  {
    id: 'papas-doradas',
    title: 'Papas Doradas Familiares',
    subtitle: 'Porción Grande Sazonada + Golf y Llajua',
    portions: '3 pers.',
    prepTime: '6 min',
    priceBs: 22,
    category: 'sides',
    image: '/images/cat-fries.jpg',
    spicy: false,
    allowCustomization: false,
    available: true,
    hidden: false,
  },
  {
    id: 'refresco-cola',
    title: 'Cola Helada con Limón',
    subtitle: 'Vaso Grande bien Frío con Hielo',
    portions: '500 ml',
    prepTime: '2 min',
    priceBs: 15,
    category: 'drinks',
    image: '/images/cat-drink.jpg',
    spicy: false,
    allowCustomization: false,
    available: true,
    hidden: false,
  },
  {
    id: 'sundae-choco',
    title: 'Copa Sundae Choco-Fudge',
    subtitle: 'Helado Cremoso de Vainilla + Chocolate',
    portions: '1 pers.',
    prepTime: '3 min',
    priceBs: 18,
    badge: { text: 'PROMO', tone: 'amber' },
    category: 'desserts',
    image: '/images/cat-dessert.jpg',
    spicy: false,
    allowCustomization: false,
    available: true,
    hidden: false,
  },
];

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    title: '¡Descuento exclusivo en combos!',
    body: 'Aplica tu cupón directo en el carrito al pedir por el Menú QR.',
    time: 'Hace 2 min',
    unread: true,
  },
  {
    id: 'n2',
    title: 'Tanda recién salida de cocina',
    body: 'Pollo broaster dorado y picante listo al instante para tu mesa.',
    time: 'Hace 12 min',
    unread: true,
  },
  {
    id: 'n3',
    title: 'Pago QR Simple disponible',
    body: 'Descarga el QR del local, adjunta tu comprobante y recibe confirmación en vivo.',
    time: 'Hace 30 min',
    unread: true,
  },
];

export function formatBs(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasDecimals = Math.round(rounded * 100) % 100 !== 0;
  return `Bs. ${hasDecimals ? rounded.toFixed(2) : rounded.toFixed(0)}`;
}

export function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'mi-polleria';
}
