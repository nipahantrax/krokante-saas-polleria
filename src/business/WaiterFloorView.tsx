import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  SlidersHorizontal,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { DishCustomizerModal } from '../components/DishCustomizerModal';
import { ShowroomFloorView } from '../components/ShowroomFloorView';
import {
  CHICKEN_CUTS,
  DEFAULT_CATEGORIES,
  formatBs,
  ProductItem,
  SIDE_CHOICES,
  TenantConfig,
} from '../data/menuData';
import {
  ComputedTableLiveInfo,
  computeLiveTablesOverview,
  createNewOrder,
  getEffectivePaymentQrUrl,
  getStatusLabel,
  OrderItemCustomization,
  OrderLineItem,
  OrderRecord,
  PaymentMethod,
  playKitchenChime,
  printThermalTicket,
  resolveTableServiceCall,
  RestaurantTable,
  sanitizeText,
  settleAndReleaseTable,
  TableReservation,
  TableServiceCall,
  updateOrderStatus,
} from '../utils/tenantStore';

interface WaiterFloorViewProps {
  tenant: TenantConfig;
  products: ProductItem[];
  orders: OrderRecord[];
  tables: RestaurantTable[];
  reservations: TableReservation[];
  tableCalls: TableServiceCall[];
  soundEnabled: boolean;
  onDataChanged: () => void;
  onNotify: (msg: string) => void;
}

export function WaiterFloorView({
  tenant,
  products,
  orders,
  tables,
  reservations,
  tableCalls,
  soundEnabled,
  onDataChanged,
  onNotify,
}: WaiterFloorViewProps) {
  const [activeTableNum, setActiveTableNum] = useState<number | null>(null);
  const [drawerTab, setDrawerTab] = useState<'cuenta' | 'comandero'>('comandero');

  // Comandero táctil rápido del mesero
  const [catFilter, setCatFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [draftItems, setDraftItems] = useState<OrderLineItem[]>([]);
  const [dinerName, setDinerName] = useState('');
  const [kitchenNote, setKitchenNote] = useState('');
  const [customizingProduct, setCustomizingProduct] = useState<ProductItem | null>(null);

  // Cobro en mesa
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('efectivo');
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    getEffectivePaymentQrUrl(tenant).then(setQrUrl).catch(() => {});
  }, [tenant]);

  const liveTables = useMemo(
    () => computeLiveTablesOverview(tables, orders, reservations, tableCalls),
    [orders, reservations, tableCalls, tables]
  );

  // Todas las órdenes de salón que Cocina ya marcó como LISTAS para llevar a la mesa
  const readyKitchenTrays = useMemo(
    () =>
      orders.filter(
        (o) => o.modality === 'mesa' && o.status === 'listo' && !o.tableClosed
      ),
    [orders]
  );

  // Llamados activos de clientes en mesa (Mesero / Llajua / La Cuenta)
  const activeCalls = useMemo(
    () => tableCalls.filter((c) => !c.resolved),
    [tableCalls]
  );

  const selectedTableInfo = useMemo<ComputedTableLiveInfo | null>(
    () =>
      activeTableNum
        ? liveTables.find((t) => t.table.number === activeTableNum) ?? null
        : null,
    [activeTableNum, liveTables]
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.hidden) return false;
      const catOk =
        catFilter === 'all' ||
        p.category === catFilter ||
        Boolean(p.secondaryCategories?.includes(catFilter as never));
      const qOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [catFilter, products, search]);

  const qtyByProd = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of draftItems) {
      map[it.productId] = (map[it.productId] ?? 0) + it.qty;
    }
    return map;
  }, [draftItems]);

  const draftTotalBs = useMemo(
    () => draftItems.reduce((s, i) => s + i.unitPriceBs * i.qty, 0),
    [draftItems]
  );

  const handleOpenTablePanel = (tableNum: number) => {
    const info = liveTables.find((t) => t.table.number === tableNum);
    setActiveTableNum(tableNum);
    setDraftItems([]);
    setKitchenNote('');
    if (info && info.openTableOrders.length > 0) {
      setDinerName(info.openTableOrders[0].customerName);
      setDrawerTab('cuenta');
    } else {
      setDinerName('');
      setDrawerTab('comandero');
    }
  };

  const addDishFast = (
    product: ProductItem,
    qty = 1,
    custom?: OrderItemCustomization,
    extrasBs = 0
  ) => {
    if (product.available === false) {
      onNotify(`"${product.title}" está agotado en cocina`);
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

    setDraftItems((prev) => {
      const idx = prev.findIndex(
        (e) =>
          JSON.stringify({ id: e.productId, customization: e.customization }) === key
      );
      if (idx >= 0) {
        return prev.map((e, i) => (i === idx ? { ...e, qty: e.qty + qty } : e));
      }
      return [
        ...prev,
        {
          lineId: `waiter-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

  const decrementDishFast = (prodId: string) => {
    setDraftItems((prev) => {
      let target = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].productId === prodId) {
          target = i;
          break;
        }
      }
      if (target === -1) return prev;
      return prev
        .map((e, idx) => (idx === target ? { ...e, qty: e.qty - 1 } : e))
        .filter((e) => e.qty > 0);
    });
  };

  const handleSendWaiterComanda = () => {
    if (!activeTableNum || draftItems.length === 0) {
      onNotify('Marca al menos un plato para enviar a cocina');
      return;
    }
    const cleanCustomer =
      sanitizeText(dinerName.trim(), 48) || `Comensal Mesa #${activeTableNum}`;

    const created = createNewOrder(tenant.slug, {
      customerName: cleanCustomer,
      customerPhone: '',
      modality: 'mesa',
      tableNumber: activeTableNum,
      orderSource: 'mesero',
      paymentMethod: 'efectivo',
      paymentStatus: 'pendiente',
      generalNote: sanitizeText(kitchenNote.trim(), 100) || undefined,
      items: draftItems,
      subtotalBs: draftTotalBs,
      discountBs: 0,
      totalBs: draftTotalBs,
    });

    if (soundEnabled) playKitchenChime();
    setDraftItems([]);
    setKitchenNote('');
    onDataChanged();
    setDrawerTab('cuenta');
    onNotify(
      `¡Comanda #${created.folio} de Mesa #${activeTableNum} enviada directo a Cocina!`
    );
  };

  const handleServeTrayToTable = (order: OrderRecord) => {
    updateOrderStatus(tenant.slug, order.id, 'entregado');
    onDataChanged();
    onNotify(
      `✓ Orden #${order.folio} servida en Mesa #${order.tableNumber} (cuenta sigue abierta)`
    );
  };

  const handleSettleAndFreeTable = (tableNum: number, billTotalBs: number) => {
    settleAndReleaseTable(tenant.slug, tableNum, settleMethod);
    onDataChanged();
    setActiveTableNum(null);
    onNotify(
      `✓ Cuenta de ${formatBs(billTotalBs)} cobrada y Mesa #${tableNum} liberada en el Salón`
    );
  };

  return (
    <div className="waiter-station-stack">
      {/* ALERTAS EN VIVO PARA EL MESERO: 1) BANDEJAS LISTAS EN COCINA + 2) LLAMADOS DE MESA */}
      {(readyKitchenTrays.length > 0 || activeCalls.length > 0) && (
        <div className="waiter-live-alerts-grid">
          {readyKitchenTrays.map((ord) => (
            <div key={ord.id} className="waiter-alert-card is-kitchen-ready">
              <div className="waiter-alert-info">
                <span className="waiter-alert-pill is-green">
                  <ChefHat size={13} /> ¡LISTO EN BARRA DE COCINA!
                </span>
                <strong>
                  Mesa #{ord.tableNumber} • Orden #{ord.folio} ({ord.customerName})
                </strong>
                <small>
                  {ord.items.map((i) => `${i.qty}× ${i.title}`).join(' • ')}
                </small>
              </div>
              <button
                type="button"
                className="waiter-serve-now-btn"
                onClick={() => handleServeTrayToTable(ord)}
              >
                <CheckCircle2 size={15} />
                <span>Servir en Mesa #{ord.tableNumber}</span>
              </button>
            </div>
          ))}

          {activeCalls.map((call) => (
            <div key={call.id} className="waiter-alert-card is-table-call">
              <div className="waiter-alert-info">
                <span className="waiter-alert-pill is-amber">
                  <BellRing size={13} /> LLAMADO EN SALÓN
                </span>
                <strong>
                  Mesa #{call.tableNumber}: {call.label}
                </strong>
                <small>
                  Hace {Math.max(1, Math.floor((Date.now() - call.createdAt) / 60000))}{' '}
                  min
                </small>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="secondary-warm-btn"
                  onClick={() => handleOpenTablePanel(call.tableNumber)}
                >
                  Abrir Mesa #{call.tableNumber}
                </button>
                <button
                  type="button"
                  className="verify-pay-confirm-btn"
                  onClick={() => {
                    resolveTableServiceCall(tenant.slug, call.id);
                    onDataChanged();
                    onNotify(`Llamado de Mesa #${call.tableNumber} atendido`);
                  }}
                >
                  <Check size={14} /> Atendido
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PLANO SHOWROOM 2.5D DEL SALÓN PARA EL MESERO */}
      <ShowroomFloorView
        tenant={tenant}
        liveTables={liveTables}
        reservations={reservations}
        currentTableNumber={activeTableNum}
        isStaffContext
        onSelectTableForMenu={handleOpenTablePanel}
        onTablesMutated={onDataChanged}
        onReservationCreated={() => onDataChanged()}
        onNotify={onNotify}
      />

      {/* MODAL / COMANDERO OPERATIVO DE LA MESA SELECCIONADA POR EL MESERO */}
      {selectedTableInfo && (
        <div
          className="modal-backdrop"
          onClick={() => setActiveTableNum(null)}
        >
          <div
            className="modal-panel is-wide-table-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Atención de Mesa #${selectedTableInfo.table.number}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grab-bar" />
            <div className="sheet-header">
              <div>
                <span className="eyebrow-tag">
                  ESTACIÓN DE MESERO • {selectedTableInfo.table.zone.toUpperCase()}
                </span>
                <h3 className="sheet-title">
                  Mesa #{selectedTableInfo.table.number} ({selectedTableInfo.table.capacity}{' '}
                  sillas)
                </h3>
              </div>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setActiveTableNum(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="table-modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'comandero'}
                className={`table-modal-tab ${
                  drawerTab === 'comandero' ? 'is-active' : ''
                }`}
                onClick={() => setDrawerTab('comandero')}
              >
                <Plus size={15} />
                <span>
                  {selectedTableInfo.openTableOrders.length > 0
                    ? 'Agregar Ronda / Más Platos'
                    : 'Tomar Pedido Rápido'}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'cuenta'}
                className={`table-modal-tab ${
                  drawerTab === 'cuenta' ? 'is-active' : ''
                }`}
                onClick={() => setDrawerTab('cuenta')}
              >
                <Utensils size={15} />
                <span>
                  Cuenta de Mesa ({formatBs(selectedTableInfo.tableBillTotalBs)})
                </span>
              </button>
            </div>

            {drawerTab === 'comandero' ? (
              <div className="waiter-comandero-body">
                <div className="pos-categories-pills">
                  {DEFAULT_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`choice-chip ${
                        catFilter === c.id ? 'is-selected' : ''
                      }`}
                      onClick={() => setCatFilter(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <label className="kds-search-box" style={{ background: '#faf5ef' }}>
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Buscar plato o bebida..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>

                <div className="waiter-touch-grid">
                  {filteredCatalog.map((prod) => {
                    const qty = qtyByProd[prod.id] ?? 0;
                    const soldOut = prod.available === false;
                    return (
                      <div
                        key={prod.id}
                        className={`pos-product-card ${qty > 0 ? 'is-selected' : ''} ${
                          soldOut ? 'is-soldout' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className="pos-product-tap-area"
                          disabled={soldOut}
                          onClick={() => addDishFast(prod)}
                        >
                          <div className="pos-product-img-wrap" style={{ height: 86 }}>
                            <img src={prod.image} alt={prod.title} />
                            {qty > 0 && <span className="pos-qty-badge">{qty}×</span>}
                          </div>
                          <div className="pos-product-body">
                            <h4>{prod.title}</h4>
                            <span className="pos-product-price">
                              {formatBs(prod.priceBs)}
                            </span>
                          </div>
                        </button>

                        <div className="pos-product-bottom-actions">
                          {qty > 0 ? (
                            <div className="pos-card-stepper">
                              <button
                                type="button"
                                className="pos-step-btn"
                                onClick={() => decrementDishFast(prod.id)}
                              >
                                <Minus size={13} />
                              </button>
                              <strong>{qty}</strong>
                              <button
                                type="button"
                                className="pos-step-btn is-plus"
                                onClick={() => addDishFast(prod)}
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="pos-quick-add-pill"
                              disabled={soldOut}
                              onClick={() => addDishFast(prod)}
                            >
                              + Sumar
                            </button>
                          )}

                          {!soldOut && prod.allowCustomization !== false && (
                            <button
                              type="button"
                              className="pos-custom-btn"
                              onClick={() => setCustomizingProduct(prod)}
                            >
                              <SlidersHorizontal size={12} />{' '}
                              {(prod.hasChickenCuts ?? prod.category === 'buckets')
                                ? 'Presa'
                                : 'Extras'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {draftItems.length > 0 && (
                  <div className="waiter-draft-summary">
                    <div className="waiter-draft-head">
                      <strong>
                        Comanda a enviar ({draftItems.reduce((a, b) => a + b.qty, 0)}{' '}
                        ítems • {formatBs(draftTotalBs)})
                      </strong>
                      <button
                        type="button"
                        className="pos-clear-btn"
                        onClick={() => setDraftItems([])}
                      >
                        <Trash2 size={13} /> Vaciar
                      </button>
                    </div>

                    <div className="online-pay-items">
                      {draftItems.map((it) => (
                        <span key={it.lineId} className="online-item-chip">
                          {it.qty}× {it.title}{' '}
                          {it.customization.cut ? `(${it.customization.cut})` : ''}
                        </span>
                      ))}
                    </div>

                    <div className="checkout-grid-2">
                      <input
                        type="text"
                        className="form-text-input"
                        placeholder="Nombre del cliente (opcional)"
                        value={dinerName}
                        onChange={(e) => setDinerName(e.target.value)}
                      />
                      <input
                        type="text"
                        className="form-text-input"
                        placeholder="Nota para cocina (ej. sin ensalada, bien dorado)"
                        value={kitchenNote}
                        onChange={(e) => setKitchenNote(e.target.value)}
                      />
                    </div>

                    <button
                      type="button"
                      className="pos-submit-kitchen-btn"
                      onClick={handleSendWaiterComanda}
                    >
                      <ChefHat size={18} />
                      <span>
                        ENVIAR A COCINA (MESA #{selectedTableInfo.table.number}) •{' '}
                        {formatBs(draftTotalBs)}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* PESTAÑA 2: CUENTA ACUMULADA DE LA MESA + SERVIR PLATOS + COBRAR Y LIBERAR */
              <div className="waiter-bill-body">
                {selectedTableInfo.openTableOrders.length === 0 ? (
                  <div className="empty-state-card">
                    <p className="empty-state-title">
                      Mesa #{selectedTableInfo.table.number} sin órdenes activas
                    </p>
                    <p className="empty-state-desc">
                      Pasa a la pestaña "Tomar Pedido Rápido" para enviar platos a
                      cocina.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="waiter-orders-list">
                      {selectedTableInfo.openTableOrders.map((ord) => (
                        <div key={ord.id} className="waiter-round-card">
                          <div className="online-pay-top">
                            <strong>
                              Comanda #{ord.folio} • {ord.customerName}
                            </strong>
                            <span
                              className={`online-pay-status-pill ${
                                ord.status === 'listo' || ord.status === 'entregado'
                                  ? 'is-ok'
                                  : 'is-wait'
                              }`}
                            >
                              {ord.status === 'entregado'
                                ? 'SERVIDO EN MESA ✓'
                                : getStatusLabel(ord.status).toUpperCase()}
                            </span>
                          </div>

                          <div className="online-pay-items">
                            {ord.items.map((it) => (
                              <span key={it.lineId} className="online-item-chip">
                                {it.qty}× {it.title} ({formatBs(it.unitPriceBs * it.qty)})
                              </span>
                            ))}
                          </div>

                          <div className="online-pay-footer">
                            <strong>Subtotal ronda: {formatBs(ord.totalBs)}</strong>
                            <div style={{ display: 'flex', gap: 6 }}>
                              {ord.status === 'listo' && (
                                <button
                                  type="button"
                                  className="verify-pay-confirm-btn"
                                  onClick={() => handleServeTrayToTable(ord)}
                                >
                                  <CheckCircle2 size={14} /> Marcar Servido en Mesa
                                </button>
                              )}
                              <button
                                type="button"
                                className="comanda-util-btn"
                                onClick={() => printThermalTicket(ord, tenant)}
                              >
                                <Printer size={13} /> Pre-Cuenta 80mm
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pos-form-block">
                      <span className="pos-block-label">
                        CIERRE Y COBRO DE MESA #{selectedTableInfo.table.number}
                      </span>
                      <div className="choice-chips-wrap">
                        <button
                          type="button"
                          className={`choice-chip ${
                            settleMethod === 'efectivo' ? 'is-selected' : ''
                          }`}
                          onClick={() => setSettleMethod('efectivo')}
                        >
                          <Banknote size={14} /> Efectivo (Bs.)
                        </button>
                        <button
                          type="button"
                          className={`choice-chip ${
                            settleMethod === 'qr' ? 'is-selected' : ''
                          }`}
                          onClick={() => setSettleMethod('qr')}
                        >
                          <QrCode size={14} /> QR Simple en Mesa
                        </button>
                        <button
                          type="button"
                          className={`choice-chip ${
                            settleMethod === 'tarjeta' ? 'is-selected' : ''
                          }`}
                          onClick={() => setSettleMethod('tarjeta')}
                        >
                          <CreditCard size={14} /> Tarjeta POS
                        </button>
                      </div>

                      {settleMethod === 'qr' && qrUrl && (
                        <div className="pos-qr-inline-box">
                          <img src={qrUrl} alt="QR de cobro" width={96} height={96} />
                          <div>
                            <strong>{tenant.paymentBankLabel}</strong>
                            <p>
                              Muestra este QR en la mesa para cobrar{' '}
                              <strong>
                                {formatBs(selectedTableInfo.tableBillTotalBs)}
                              </strong>
                              .
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="summary-line is-total">
                        <span>Total Cuenta Mesa #{selectedTableInfo.table.number}</span>
                        <span>{formatBs(selectedTableInfo.tableBillTotalBs)}</span>
                      </div>

                      <button
                        type="button"
                        className="pos-submit-kitchen-btn"
                        onClick={() =>
                          handleSettleAndFreeTable(
                            selectedTableInfo.table.number,
                            selectedTableInfo.tableBillTotalBs
                          )
                        }
                      >
                        <CheckCircle2 size={18} />
                        <span>
                          COBRAR {formatBs(selectedTableInfo.tableBillTotalBs)} Y LIBERAR
                          MESA #{selectedTableInfo.table.number}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {customizingProduct && (
        <DishCustomizerModal
          product={customizingProduct}
          onClose={() => setCustomizingProduct(null)}
          onConfirm={(prod, qty, custom, extrasBs) => {
            addDishFast(prod, qty, custom, extrasBs);
            setCustomizingProduct(null);
          }}
        />
      )}
    </div>
  );
}
