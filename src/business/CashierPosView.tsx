import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Bike,
  Calculator,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Eye,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  Trash2,
  UserCheck,
  Utensils,
} from 'lucide-react';
import { DishCustomizerModal } from '../components/DishCustomizerModal';
import {
  CHICKEN_CUTS,
  DEFAULT_CATEGORIES,
  EXTRA_OPTIONS,
  formatBs,
  ProductItem,
  SIDE_CHOICES,
  TenantConfig,
} from '../data/menuData';
import {
  buildGoogleMapsLink,
  createNewOrder,
  getEffectivePaymentQrUrl,
  getModalityLabel,
  getPaymentLabel,
  getStatusLabel,
  isSafeHttpUrl,
  OrderItemCustomization,
  OrderLineItem,
  OrderModality,
  OrderRecord,
  PaymentMethod,
  PaymentStatus,
  playKitchenChime,
  printThermalTicket,
  RestaurantTable,
  sanitizeText,
  settleAndReleaseTable,
  TableReservation,
  TableServiceCall,
} from '../utils/tenantStore';
import { LiveTablesManagerView } from './LiveTablesManagerView';

interface CashierPosViewProps {
  tenant: TenantConfig;
  products: ProductItem[];
  orders: OrderRecord[];
  tables: RestaurantTable[];
  reservations: TableReservation[];
  tableCalls: TableServiceCall[];
  soundEnabled: boolean;
  onOrdersChanged: () => void;
  onVerifyOnlinePayment: (orderId: string, nextStatus: PaymentStatus) => void;
  onPreviewReceipt: (payload: {
    folio: string;
    url: string;
    customerName: string;
    totalBs: number;
  }) => void;
  onNotify: (msg: string) => void;
}

export function CashierPosView({
  tenant,
  products,
  orders,
  tables,
  reservations,
  tableCalls,
  soundEnabled,
  onOrdersChanged,
  onVerifyOnlinePayment,
  onPreviewReceipt,
  onNotify,
}: CashierPosViewProps) {
  const [subMode, setSubMode] = useState<
    'mostrador' | 'pagos_online' | 'mesas_reservas'
  >('mostrador');
  const [posCategory, setPosCategory] = useState<string>('all');
  const [posSearch, setPosSearch] = useState('');

  // Ticket actual del cajero en mostrador
  const [posCart, setPosCart] = useState<OrderLineItem[]>([]);
  const [posModality, setPosModality] = useState<OrderModality>('llevar');
  const [posTable, setPosTable] = useState<number>(1);
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerNit, setPosCustomerNit] = useState('');
  const [posNote, setPosNote] = useState('');
  const [posPaymentMethod, setPosPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [applyPromo, setApplyPromo] = useState(false);
  const [autoPrintTicket, setAutoPrintTicket] = useState(false);
  const [posQrUrl, setPosQrUrl] = useState('');

  // Modal de personalización rápida (presa/sabor/extras) para el cajero
  const [customizingProduct, setCustomizingProduct] = useState<ProductItem | null>(null);
  const [editingLine, setEditingLine] = useState<OrderLineItem | null>(null);

  // Última orden cobrada en caja (para reimprimir ticket en 1 clic)
  const [lastCashierOrder, setLastCashierOrder] = useState<OrderRecord | null>(null);

  // Filtro en bandeja de pagos online
  const [onlineFilter, setOnlineFilter] = useState<'pendientes' | 'todos'>('pendientes');

  useEffect(() => {
    getEffectivePaymentQrUrl(tenant).then(setPosQrUrl).catch(() => {});
  }, [tenant]);

  const visibleProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (p.hidden) return false;
      const catOk =
        posCategory === 'all' ||
        p.category === posCategory ||
        Boolean(p.secondaryCategories?.includes(posCategory as never));
      const searchOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [posCategory, posSearch, products]);

  const qtyByProduct = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of posCart) {
      map[item.productId] = (map[item.productId] ?? 0) + item.qty;
    }
    return map;
  }, [posCart]);

  // Pedidos Online fuera del local (Para llevar / Delivery) que verifican pago por WhatsApp
  const onlineOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.orderSource !== 'caja' &&
          o.modality !== 'mesa' &&
          o.status !== 'cancelado'
      ),
    [orders]
  );

  // Cuentas abiertas de mesas en el salón que aún no pagaron
  const openSalonTableGroups = useMemo(() => {
    const byTable = new Map<
      number,
      { tableNumber: number; totalBs: number; orders: OrderRecord[] }
    >();
    for (const ord of orders) {
      if (
        ord.modality === 'mesa' &&
        ord.tableNumber &&
        ord.status !== 'cancelado' &&
        !ord.tableClosed &&
        ord.paymentStatus !== 'verificado'
      ) {
        const prev = byTable.get(ord.tableNumber);
        byTable.set(ord.tableNumber, {
          tableNumber: ord.tableNumber,
          totalBs: (prev?.totalBs ?? 0) + ord.totalBs,
          orders: [...(prev?.orders ?? []), ord],
        });
      }
    }
    return Array.from(byTable.values()).sort((a, b) => a.tableNumber - b.tableNumber);
  }, [orders]);

  const pendingOnlineCount = useMemo(
    () => onlineOrders.filter((o) => o.paymentStatus !== 'verificado').length,
    [onlineOrders]
  );

  const activeReservationsCount = useMemo(
    () =>
      reservations.filter(
        (r) => r.status === 'confirmada' || r.status === 'en_mesa'
      ).length,
    [reservations]
  );

  const displayedOnlineOrders = useMemo(
    () =>
      onlineFilter === 'pendientes'
        ? onlineOrders.filter((o) => o.paymentStatus !== 'verificado')
        : onlineOrders,
    [onlineFilter, onlineOrders]
  );

  const addProductFast = (
    product: ProductItem,
    qty = 1,
    custom?: OrderItemCustomization,
    extrasBs = 0
  ) => {
    if (product.available === false) {
      onNotify(`"${product.title}" está marcado como agotado`);
      return;
    }
    const hasCuts =
      product.allowCustomization !== false &&
      (product.hasChickenCuts ?? product.category === 'buckets');
    const customization: OrderItemCustomization = custom ?? {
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
    };
    const unitPriceBs = product.priceBs + extrasBs;
    const key = JSON.stringify({ id: product.id, customization });

    setPosCart((prev) => {
      const idx = prev.findIndex(
        (entry) =>
          JSON.stringify({ id: entry.productId, customization: entry.customization }) ===
          key
      );
      if (idx >= 0) {
        return prev.map((entry, i) =>
          i === idx ? { ...entry, qty: entry.qty + qty } : entry
        );
      }
      return [
        ...prev,
        {
          lineId: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          title: product.title,
          image: product.image,
          basePriceBs: product.priceBs,
          extrasPriceBs: extrasBs,
          unitPriceBs,
          qty,
          customization,
        },
      ];
    });
  };

  const decrementProductFast = (productId: string) => {
    setPosCart((prev) => {
      let targetIdx = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].productId === productId) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx === -1) return prev;
      return prev
        .map((entry, idx) =>
          idx === targetIdx ? { ...entry, qty: entry.qty - 1 } : entry
        )
        .filter((entry) => entry.qty > 0);
    });
  };

  const updateLineQty = (lineId: string, delta: number) => {
    setPosCart((prev) =>
      prev
        .map((entry) =>
          entry.lineId === lineId
            ? { ...entry, qty: Math.max(0, entry.qty + delta) }
            : entry
        )
        .filter((entry) => entry.qty > 0)
    );
  };

  const replaceLine = (
    lineId: string,
    product: ProductItem,
    qty: number,
    customization: OrderItemCustomization,
    extrasBs: number
  ) => {
    const unitPriceBs = product.priceBs + extrasBs;
    setPosCart((prev) =>
      prev.map((entry) =>
        entry.lineId === lineId
          ? {
              ...entry,
              qty,
              basePriceBs: product.priceBs,
              extrasPriceBs: extrasBs,
              unitPriceBs,
              customization,
            }
          : entry
      )
    );
  };

  const totalItemsCount = useMemo(
    () => posCart.reduce((acc, item) => acc + item.qty, 0),
    [posCart]
  );

  const subtotalBs = useMemo(
    () => posCart.reduce((sum, item) => sum + item.unitPriceBs * item.qty, 0),
    [posCart]
  );

  const promoPct = tenant.promo.enabled ? tenant.promo.discountPct : 0;
  const discountBs =
    applyPromo && promoPct > 0
      ? Math.round(subtotalBs * (promoPct / 100) * 100) / 100
      : 0;
  const totalBs = Math.max(0, subtotalBs - discountBs);

  const cashReceivedNum = Number.parseFloat(cashReceivedInput) || 0;
  const cashChangeBs =
    posPaymentMethod === 'efectivo' && cashReceivedNum > totalBs
      ? Math.round((cashReceivedNum - totalBs) * 100) / 100
      : 0;
  const cashShortfall =
    posPaymentMethod === 'efectivo' &&
    cashReceivedInput.trim() !== '' &&
    cashReceivedNum < totalBs;

  const handleSubmitPosOrder = (e: FormEvent) => {
    e.preventDefault();
    if (posCart.length === 0) {
      onNotify('Toca las fotos de los productos para armar el pedido');
      return;
    }
    if (cashShortfall) {
      onNotify(`El efectivo recibido es menor al total de ${formatBs(totalBs)}`);
      return;
    }

    const finalCustomer =
      sanitizeText(posCustomerName.trim(), 50) ||
      (posModality === 'mesa' ? `Mesa #${posTable}` : 'Cliente Mostrador');

    const cleanNit = sanitizeText(posCustomerNit.trim(), 24);
    const combinedNote = [
      cleanNit ? `NIT/CI: ${cleanNit}` : '',
      sanitizeText(posNote.trim(), 90),
    ]
      .filter(Boolean)
      .join(' • ');

    const created = createNewOrder(tenant.slug, {
      customerName: finalCustomer,
      customerPhone: '',
      modality: posModality,
      tableNumber: posModality === 'mesa' ? posTable : undefined,
      orderSource: 'caja',
      paymentMethod: posPaymentMethod,
      paymentStatus: 'verificado',
      cashReceivedBs:
        posPaymentMethod === 'efectivo' && cashReceivedNum > 0
          ? cashReceivedNum
          : undefined,
      cashChangeBs:
        posPaymentMethod === 'efectivo' && cashReceivedNum > 0
          ? cashChangeBs
          : undefined,
      generalNote: combinedNote || undefined,
      items: posCart,
      subtotalBs,
      discountBs,
      totalBs,
    });

    if (soundEnabled) playKitchenChime();
    if (autoPrintTicket) {
      printThermalTicket(created, tenant);
    }

    setLastCashierOrder(created);
    setPosCart([]);
    setPosCustomerName('');
    setPosCustomerNit('');
    setPosNote('');
    setCashReceivedInput('');
    setApplyPromo(false);
    onOrdersChanged();
    onNotify(`¡Orden #${created.folio} cobrada y enviada directo a Cocina!`);
  };

  const buildCashierCustomerWhatsAppUrl = (order: OrderRecord): string => {
    const cleanPhone = order.customerPhone.replace(/\D/g, '');
    const targetDigits = cleanPhone
      ? cleanPhone.startsWith('591')
        ? cleanPhone
        : `591${cleanPhone}`
      : `${tenant.countryPrefix}${tenant.whatsappLocal}`.replace(/\D/g, '');
    const text =
      order.paymentStatus === 'verificado'
        ? `Hola ${order.customerName}, confirmamos la recepción de tu pago de ${formatBs(
            order.totalBs
          )} para tu pedido *#${order.folio}* en *${
            tenant.name
          }*. ¡Ya está en preparación en cocina!`
        : `Hola ${order.customerName}, recibimos tu pedido online *#${
            order.folio
          }* (${formatBs(order.totalBs)}) en *${
            tenant.name
          }*. Por favor envíanos por aquí tu comprobante QR para validarlo en Caja.`;
    return `https://wa.me/${targetDigits}?text=${encodeURIComponent(text)}`;
  };

  return (
    <section className="pos-section" aria-label="Terminal POS de Caja">
      {/* Selector superior dentro de Caja: Mostrador Rápido vs Bandeja de Pagos Online */}
      <div className="pos-top-switch-bar">
        <div className="pos-submode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'mostrador'}
            className={`pos-submode-btn ${subMode === 'mostrador' ? 'is-active' : ''}`}
            onClick={() => setSubMode('mostrador')}
          >
            <Calculator size={16} />
            <span>Toma Rápida en Mostrador (Fotos Táctiles)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'pagos_online'}
            className={`pos-submode-btn ${
              subMode === 'pagos_online' ? 'is-active' : ''
            }`}
            onClick={() => setSubMode('pagos_online')}
          >
            <MessageCircle size={16} />
            <span>Pagos de Pedidos Online / WhatsApp</span>
            {pendingOnlineCount > 0 && (
              <span className="pos-pending-pill">{pendingOnlineCount} pend.</span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'mesas_reservas'}
            className={`pos-submode-btn ${
              subMode === 'mesas_reservas' ? 'is-active' : ''
            }`}
            onClick={() => setSubMode('mesas_reservas')}
          >
            <CalendarDays size={16} />
            <span>Mesas en Vivo y Reservas</span>
            {activeReservationsCount > 0 && (
              <span className="pos-pending-pill is-green">
                {activeReservationsCount} res.
              </span>
            )}
          </button>
        </div>

        {lastCashierOrder && (
          <div className="pos-last-order-banner">
            <CheckCircle2 size={15} />
            <span>
              Última enviada a Cocina: <strong>#{lastCashierOrder.folio}</strong> (
              {formatBs(lastCashierOrder.totalBs)})
            </span>
            <button
              type="button"
              className="pos-reprint-btn"
              onClick={() => printThermalTicket(lastCashierOrder, tenant)}
            >
              <Printer size={13} /> Imprimir Ticket
            </button>
          </div>
        )}
      </div>

      {subMode === 'mostrador' ? (
        <div className="pos-workspace-grid">
          {/* IZQUIERDA: MATRIZ VISUAL TÁCTIL DE PRODUCTOS (1 CLIC EN FOTO = +1 AL TICKET) */}
          <div className="pos-catalog-pane">
            <div className="pos-catalog-toolbar">
              <div className="pos-categories-pills">
                {DEFAULT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`choice-chip ${
                      posCategory === cat.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setPosCategory(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <label className="kds-search-box pos-search-input">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Filtrar plato rápido (ej. pollo, burger, cola)..."
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                />
              </label>
            </div>

            <p className="pos-touch-hint">
              Toca la imagen de cualquier producto para sumarlo al instante al pedido del
              cliente:
            </p>

            <div className="pos-products-grid">
              {visibleProducts.map((product) => {
                const qty = qtyByProduct[product.id] ?? 0;
                const soldOut = product.available === false;

                return (
                  <div
                    key={product.id}
                    className={`pos-product-card ${qty > 0 ? 'is-selected' : ''} ${
                      soldOut ? 'is-soldout' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="pos-product-tap-area"
                      disabled={soldOut}
                      onClick={() => addProductFast(product)}
                    >
                      <div className="pos-product-img-wrap">
                        <img
                          src={product.image}
                          alt={product.title}
                          width={140}
                          height={115}
                          loading="eager"
                        />
                        {qty > 0 && <span className="pos-qty-badge">{qty}×</span>}
                        {soldOut && <span className="pos-soldout-tag">AGOTADO</span>}
                      </div>

                      <div className="pos-product-body">
                        <h4>{product.title}</h4>
                        <span className="pos-product-price">
                          {formatBs(product.priceBs)}
                        </span>
                      </div>
                    </button>

                    <div className="pos-product-bottom-actions">
                      {qty > 0 ? (
                        <div className="pos-card-stepper">
                          <button
                            type="button"
                            className="pos-step-btn"
                            aria-label={`Restar ${product.title}`}
                            onClick={() => decrementProductFast(product.id)}
                          >
                            <Minus size={14} strokeWidth={2.8} />
                          </button>
                          <strong>{qty}</strong>
                          <button
                            type="button"
                            className="pos-step-btn is-plus"
                            aria-label={`Sumar ${product.title}`}
                            onClick={() => addProductFast(product)}
                          >
                            <Plus size={14} strokeWidth={2.8} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="pos-quick-add-pill"
                          disabled={soldOut}
                          onClick={() => addProductFast(product)}
                        >
                          <Plus size={13} /> Marcar
                        </button>
                      )}

                      {!soldOut && product.allowCustomization !== false && (
                        <button
                          type="button"
                          className="pos-custom-btn"
                          title="Personalizar plato o extras"
                          onClick={() => {
                            setEditingLine(null);
                            setCustomizingProduct(product);
                          }}
                        >
                          <SlidersHorizontal size={13} />
                          <span>
                            {(product.hasChickenCuts ?? product.category === 'buckets')
                              ? 'Presa'
                              : 'Extras'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* DERECHA: TICKET DE CAJA, DATOS DEL CLIENTE, CAMBIO EN BS. Y BOTÓN ENVIAR A COCINA */}
          <aside className="pos-ticket-pane" aria-label="Ticket de cobro en Caja">
            <form className="pos-ticket-card" onSubmit={handleSubmitPosOrder}>
              <div className="pos-ticket-header">
                <div>
                  <span className="eyebrow-tag">TICKET DE MOSTRADOR • CAJA POS</span>
                  <h3 className="sheet-title">
                    Orden Actual ({totalItemsCount}{' '}
                    {totalItemsCount === 1 ? 'ítem' : 'ítems'})
                  </h3>
                </div>
                {posCart.length > 0 && (
                  <button
                    type="button"
                    className="pos-clear-btn"
                    onClick={() => {
                      setPosCart([]);
                      setCashReceivedInput('');
                    }}
                  >
                    <Trash2 size={14} /> Limpiar
                  </button>
                )}
              </div>

              {/* Líneas seleccionadas */}
              {posCart.length === 0 ? (
                <div className="pos-empty-ticket">
                  <Calculator size={28} strokeWidth={1.6} />
                  <p>Sin productos marcados</p>
                  <small>
                    Cuando el cliente pida (ej. <em>"1 pollo y 1 hamburguesa"</em>), toca
                    sus fotos a la izquierda para cargarlos rápido.
                  </small>
                </div>
              ) : (
                <div className="pos-ticket-lines">
                  {posCart.map((line) => (
                    <div key={line.lineId} className="pos-line-row">
                      <div className="pos-line-info">
                        <strong>
                          {line.qty}× {line.title}
                        </strong>
                        <small>
                          {[
                            line.customization.cut,
                            line.customization.preparation,
                            line.customization.extraIds.length > 0
                              ? `+${line.customization.extraIds
                                  .map(
                                    (id) =>
                                      EXTRA_OPTIONS.find((e) => e.id === id)?.label
                                  )
                                  .filter(Boolean)
                                  .join(', ')}`
                              : '',
                            line.customization.note
                              ? `"${line.customization.note}"`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </small>
                        <div className="pos-line-subactions">
                          <span className="pos-line-subtotal">
                            {formatBs(line.unitPriceBs * line.qty)}
                          </span>
                          <button
                            type="button"
                            className="edit-line-btn"
                            onClick={() => {
                              const prod = products.find(
                                (p) => p.id === line.productId
                              );
                              if (prod) {
                                setEditingLine(line);
                                setCustomizingProduct(prod);
                              }
                            }}
                          >
                            {(products.find((p) => p.id === line.productId)
                              ?.allowCustomization !== false)
                              ? 'Opciones / nota'
                              : 'Agregar nota'}
                          </button>
                        </div>
                      </div>

                      <div className="qty-controls">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => updateLineQty(line.lineId, -1)}
                        >
                          −
                        </button>
                        <span style={{ fontSize: '13px', fontWeight: 800 }}>
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          className="qty-btn is-plus"
                          onClick={() => updateLineQty(line.lineId, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Destino: Para llevar / Salón Mesa */}
              <div className="pos-form-block">
                <span className="pos-block-label">1. ENTREGA EN LOCAL</span>
                <div className="pos-modality-row">
                  <button
                    type="button"
                    className={`choice-chip ${
                      posModality === 'llevar' ? 'is-selected' : ''
                    }`}
                    onClick={() => setPosModality('llevar')}
                  >
                    <Store size={13} /> Mostrador / Para Llevar
                  </button>
                  <button
                    type="button"
                    className={`choice-chip ${
                      posModality === 'mesa' ? 'is-selected' : ''
                    }`}
                    onClick={() => setPosModality('mesa')}
                  >
                    <Utensils size={13} /> Salón / Mesa
                  </button>

                  {posModality === 'mesa' && (
                    <select
                      aria-label="Seleccionar mesa"
                      className="pos-table-select"
                      value={posTable}
                      onChange={(e) => setPosTable(Number(e.target.value))}
                    >
                      {Array.from({ length: tenant.tableCount }, (_, i) => i + 1).map(
                        (n) => (
                          <option key={n} value={n}>
                            Mesa #{n}
                          </option>
                        )
                      )}
                    </select>
                  )}
                </div>

                <div className="checkout-grid-2">
                  <label className="form-field-label">
                    <span>Nombre del Cliente (para llamar)</span>
                    <input
                      type="text"
                      className="form-text-input"
                      placeholder="Ej. Juan Pérez o Mostrador"
                      value={posCustomerName}
                      maxLength={50}
                      onChange={(e) => setPosCustomerName(e.target.value)}
                    />
                  </label>
                  <label className="form-field-label">
                    <span>NIT / CI (opcional)</span>
                    <input
                      type="text"
                      className="form-text-input"
                      placeholder="Ej. 4829102 o S/N"
                      value={posCustomerNit}
                      maxLength={22}
                      onChange={(e) => setPosCustomerNit(e.target.value)}
                    />
                  </label>
                </div>

                <label className="form-field-label">
                  <span>Observación rápida para Cocina (opcional)</span>
                  <input
                    type="text"
                    className="form-text-input"
                    placeholder="Ej. Bien dorado, salsas aparte, sin picante..."
                    value={posNote}
                    maxLength={90}
                    onChange={(e) => setPosNote(e.target.value)}
                  />
                </label>
              </div>

              {/* Método de Cobro + Calculadora Automática de Cambio en Bs. */}
              <div className="pos-form-block">
                <span className="pos-block-label">2. COBRO EN CAJA</span>
                <div className="choice-chips-wrap">
                  <button
                    type="button"
                    className={`choice-chip ${
                      posPaymentMethod === 'efectivo' ? 'is-selected' : ''
                    }`}
                    onClick={() => setPosPaymentMethod('efectivo')}
                  >
                    <Banknote size={14} /> Efectivo (Bs.)
                  </button>
                  <button
                    type="button"
                    className={`choice-chip ${
                      posPaymentMethod === 'qr' ? 'is-selected' : ''
                    }`}
                    onClick={() => setPosPaymentMethod('qr')}
                  >
                    <QrCode size={14} /> QR Simple
                  </button>
                  <button
                    type="button"
                    className={`choice-chip ${
                      posPaymentMethod === 'tarjeta' ? 'is-selected' : ''
                    }`}
                    onClick={() => setPosPaymentMethod('tarjeta')}
                  >
                    <CreditCard size={14} /> Tarjeta / POS
                  </button>
                </div>

                {posPaymentMethod === 'efectivo' && totalBs > 0 && (
                  <div className="cash-change-box">
                    <div className="cash-bills-row">
                      <span>Billetes rápidos:</span>
                      {[totalBs, 50, 100, 200]
                        .filter((val, idx, arr) => val >= totalBs && arr.indexOf(val) === idx)
                        .map((bill) => (
                          <button
                            key={bill}
                            type="button"
                            className="cash-bill-chip"
                            onClick={() => setCashReceivedInput(String(bill))}
                          >
                            {bill === totalBs ? 'Exacto' : `Bs. ${bill}`}
                          </button>
                        ))}
                    </div>

                    <div className="cash-calc-grid">
                      <label className="form-field-label">
                        <span>Efectivo recibido (Bs.)</span>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          className="form-text-input"
                          placeholder={`${totalBs}`}
                          value={cashReceivedInput}
                          onChange={(e) => setCashReceivedInput(e.target.value)}
                        />
                      </label>

                      <div
                        className={`cash-change-result ${
                          cashShortfall ? 'is-short' : ''
                        }`}
                      >
                        <span>Cambio a devolver</span>
                        <strong>
                          {cashShortfall
                            ? `Faltan ${formatBs(totalBs - cashReceivedNum)}`
                            : formatBs(cashChangeBs)}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {posPaymentMethod === 'qr' && posQrUrl && (
                  <div className="pos-qr-inline-box">
                    <img src={posQrUrl} alt="QR de cobro en mostrador" width={88} height={88} />
                    <div>
                      <strong>{tenant.paymentBankLabel}</strong>
                      <p>Muestra el QR al cliente para cobrar {formatBs(totalBs)}.</p>
                    </div>
                  </div>
                )}
              </div>

              {tenant.promo.enabled && posCart.length > 0 && (
                <div className="promo-toggle-bar">
                  <span>Descuento Promo ({promoPct}%)</span>
                  <button
                    type="button"
                    className={`promo-pill-btn ${applyPromo ? 'is-applied' : ''}`}
                    onClick={() => setApplyPromo((v) => !v)}
                  >
                    {applyPromo ? '✓ Aplicado' : `Aplicar ${promoPct}%`}
                  </button>
                </div>
              )}

              <div className="cart-summary">
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span>{formatBs(subtotalBs)}</span>
                </div>
                {applyPromo && discountBs > 0 && (
                  <div
                    className="summary-line"
                    style={{ color: '#15803d', fontWeight: 700 }}
                  >
                    <span>Descuento ({promoPct}%)</span>
                    <span>−{formatBs(discountBs)}</span>
                  </div>
                )}
                <div className="summary-line is-total">
                  <span>Total a Cobrar</span>
                  <span>{formatBs(totalBs)}</span>
                </div>
              </div>

              <label className="pos-autoprint-check">
                <input
                  type="checkbox"
                  checked={autoPrintTicket}
                  onChange={(e) => setAutoPrintTicket(e.target.checked)}
                />
                <span>Imprimir comanda térmica 80mm automáticamente al aceptar</span>
              </label>

              <button
                type="submit"
                className="pos-submit-kitchen-btn"
                disabled={posCart.length === 0 || cashShortfall}
              >
                <ChefHat size={19} />
                <span>
                  ACEPTAR, COBRAR Y ENVIAR A COCINA • {formatBs(totalBs)}
                </span>
              </button>
            </form>
          </aside>
        </div>
      ) : subMode === 'pagos_online' ? (
        /* SUB-VISTA 2: BANDEJA DE REGISTROS DE PAGO DE PEDIDOS ONLINE / WHATSAPP */
        <div className="online-payments-inbox">
          {/* Cuentas Abiertas de Salón por si el comensal se acerca a pagar su mesa en Caja */}
          {openSalonTableGroups.length > 0 && (
            <div className="whatsapp-config-card" style={{ marginBottom: 4 }}>
              <span className="eyebrow-tag">
                CUENTAS ABIERTAS DE SALÓN (COBRO EN CAJA Y LIBERACIÓN DE MESA)
              </span>
              <div className="online-payments-grid">
                {openSalonTableGroups.map((grp) => (
                  <div key={grp.tableNumber} className="online-pay-card">
                    <div className="online-pay-top">
                      <span className="online-folio-badge">
                        Salón • Mesa #{grp.tableNumber}
                      </span>
                      <strong>{formatBs(grp.totalBs)}</strong>
                    </div>
                    <div className="online-pay-items">
                      {grp.orders.flatMap((o) =>
                        o.items.map((it) => (
                          <span key={`${o.id}-${it.lineId}`} className="online-item-chip">
                            {it.qty}× {it.title}
                          </span>
                        ))
                      )}
                    </div>
                    <div className="online-pay-actions">
                      <button
                        type="button"
                        className="verify-pay-confirm-btn"
                        onClick={() => {
                          settleAndReleaseTable(
                            tenant.slug,
                            grp.tableNumber,
                            'efectivo'
                          );
                          onOrdersChanged();
                          onNotify(
                            `✓ Mesa #${grp.tableNumber} cobrada (${formatBs(
                              grp.totalBs
                            )}) y liberada`
                          );
                        }}
                      >
                        <CheckCircle2 size={14} /> Cobrar y Liberar Mesa #
                        {grp.tableNumber}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="online-inbox-header">
            <div>
              <span className="eyebrow-tag">
                PEDIDOS EN LÍNEA QUE FUERON DIRECTO A COCINA
              </span>
              <h3 className="sheet-title">
                Verificación de Pagos y Comprobantes WhatsApp
              </h3>
              <p className="customizer-desc">
                Cuando un cliente pide desde su casa o celular, la orden entra{' '}
                <strong>directo a Cocina</strong> y aquí llega el registro de pago para
                que valides el comprobante recibido en WhatsApp (+{tenant.countryPrefix}{' '}
                {tenant.whatsappLocal}).
              </p>
            </div>

            <div className="choice-chips-wrap">
              <button
                type="button"
                className={`choice-chip ${
                  onlineFilter === 'pendientes' ? 'is-selected' : ''
                }`}
                onClick={() => setOnlineFilter('pendientes')}
              >
                Pendientes de validar ({pendingOnlineCount})
              </button>
              <button
                type="button"
                className={`choice-chip ${
                  onlineFilter === 'todos' ? 'is-selected' : ''
                }`}
                onClick={() => setOnlineFilter('todos')}
              >
                Todos los Online ({onlineOrders.length})
              </button>
            </div>
          </div>

          {displayedOnlineOrders.length === 0 ? (
            <div className="empty-state-card">
              <p className="empty-state-title">
                No hay pagos online pendientes en este momento
              </p>
              <p className="empty-state-desc">
                Todos los pedidos en línea tienen su pago verificado por Caja.
              </p>
            </div>
          ) : (
            <div className="online-payments-grid">
              {displayedOnlineOrders.map((ord) => {
                const isVerified = ord.paymentStatus === 'verificado';
                const timeStr = new Date(ord.createdAt).toLocaleTimeString('es-BO', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const mapUrl = isSafeHttpUrl(ord.deliveryMapLink)
                  ? ord.deliveryMapLink!
                  : ord.deliveryCoords
                  ? buildGoogleMapsLink(ord.deliveryCoords.lat, ord.deliveryCoords.lng)
                  : '';

                return (
                  <article
                    key={ord.id}
                    className={`online-pay-card ${
                      isVerified ? 'is-verified' : 'is-pending'
                    }`}
                  >
                    <div className="online-pay-top">
                      <div>
                        <span className="online-folio-badge">#{ord.folio}</span>
                        <span className="online-clock-txt">
                          <Clock size={12} /> {timeStr} • Cocina:{' '}
                          <strong>{getStatusLabel(ord.status)}</strong>
                        </span>
                      </div>

                      <span
                        className={`online-pay-status-pill ${
                          isVerified ? 'is-ok' : 'is-wait'
                        }`}
                      >
                        {isVerified ? (
                          <>
                            <Check size={12} /> PAGO VERIFICADO
                          </>
                        ) : (
                          'ESPERANDO COMPROBANTE'
                        )}
                      </span>
                    </div>

                    <div className="online-pay-client">
                      <div>
                        <UserCheck size={14} />
                        <strong>{ord.customerName}</strong>
                        {ord.customerPhone && <span>• Cel: {ord.customerPhone}</span>}
                      </div>

                      <div className="online-pay-modality">
                        {ord.modality === 'delivery' ? (
                          <Bike size={13} />
                        ) : ord.modality === 'llevar' ? (
                          <Store size={13} />
                        ) : (
                          <Utensils size={13} />
                        )}
                        <span>{getModalityLabel(ord)}</span>
                        <span>• {getPaymentLabel(ord.paymentMethod)}</span>
                      </div>

                      {ord.deliveryAddress && (
                        <p className="online-pay-address">Dir: {ord.deliveryAddress}</p>
                      )}
                      {mapUrl && (
                        <a
                          href={mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="comanda-gps-pill"
                        >
                          <MapPin size={12} /> Ver ubicación GPS / Google Maps ↗
                        </a>
                      )}
                    </div>

                    <div className="online-pay-items">
                      {ord.items.map((it) => (
                        <span key={it.lineId} className="online-item-chip">
                          {it.qty}× {it.title}
                        </span>
                      ))}
                    </div>

                    <div className="online-pay-footer">
                      <div className="online-total-block">
                        <span>Monto a verificar</span>
                        <strong>{formatBs(ord.totalBs)}</strong>
                      </div>

                      <div className="online-pay-actions">
                        {ord.paymentReceiptUrl && (
                          <button
                            type="button"
                            className="secondary-warm-btn"
                            onClick={() =>
                              onPreviewReceipt({
                                folio: ord.folio,
                                url: ord.paymentReceiptUrl!,
                                customerName: ord.customerName,
                                totalBs: ord.totalBs,
                              })
                            }
                          >
                            <Eye size={14} /> Ver Captura QR
                          </button>
                        )}

                        <a
                          href={buildCashierCustomerWhatsAppUrl(ord)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="comanda-util-btn is-wa"
                          style={{ minHeight: 38, padding: '0 12px' }}
                        >
                          <MessageCircle size={14} />
                          <span>Chat WhatsApp</span>
                        </a>

                        {isVerified ? (
                          <button
                            type="button"
                            className="secondary-warm-btn"
                            onClick={() => onVerifyOnlinePayment(ord.id, 'pendiente')}
                          >
                            <RotateCcw size={13} /> Marcar Pendiente
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="verify-pay-confirm-btn"
                            onClick={() => onVerifyOnlinePayment(ord.id, 'verificado')}
                          >
                            <CheckCircle2 size={15} />
                            <span>Confirmar Pago Verificado</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* SUB-VISTA 3: MAPA EN VIVO DE MESAS HABILITADAS, QR SIN FILA Y RESERVAS POR DÍA/HORA */
        <LiveTablesManagerView
          tenant={tenant}
          tables={tables}
          orders={orders}
          reservations={reservations}
          tableCalls={tableCalls}
          onDataChanged={onOrdersChanged}
          onOpenPosForTable={(tblNum) => {
            setPosModality('mesa');
            setPosTable(tblNum);
            setSubMode('mostrador');
            onNotify(`Ticket POS listo para Salón • Mesa #${tblNum}`);
          }}
          onNotify={onNotify}
        />
      )}

      {/* Modal para personalizar presa/sabor/extras desde Caja POS */}
      {customizingProduct && (
        <DishCustomizerModal
          product={customizingProduct}
          initialQty={editingLine?.qty}
          initialCustomization={editingLine?.customization}
          isEditing={Boolean(editingLine)}
          onClose={() => {
            setCustomizingProduct(null);
            setEditingLine(null);
          }}
          onConfirm={(product, qty, customization, extrasUnitBs) => {
            if (editingLine) {
              replaceLine(
                editingLine.lineId,
                product,
                qty,
                customization,
                extrasUnitBs
              );
            } else {
              addProductFast(product, qty, customization, extrasUnitBs);
            }
            setCustomizingProduct(null);
            setEditingLine(null);
          }}
        />
      )}
    </section>
  );
}
