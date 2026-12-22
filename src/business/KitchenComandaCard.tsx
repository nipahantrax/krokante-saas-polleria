import {
  Ban,
  BellRing,
  Bike,
  Calculator,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Eye,
  Flame,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  RotateCcw,
  Store,
  Utensils,
} from 'lucide-react';
import { EXTRA_OPTIONS, formatBs, TenantConfig } from '../data/menuData';
import {
  buildGoogleMapsLink,
  buildWhatsAppUrl,
  getPaymentLabel,
  isSafeHttpUrl,
  OrderRecord,
  OrderStatus,
  printThermalTicket,
} from '../utils/tenantStore';

interface KitchenComandaCardProps {
  order: OrderRecord;
  tenant: TenantConfig;
  onAdvanceStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onToggleLineCheck: (orderId: string, lineId: string) => void;
  onPreviewReceipt: (payload: {
    folio: string;
    url: string;
    customerName: string;
    totalBs: number;
  }) => void;
}

export function KitchenComandaCard({
  order,
  tenant,
  onAdvanceStatus,
  onToggleLineCheck,
  onPreviewReceipt,
}: KitchenComandaCardProps) {
  const elapsedMins = Math.max(1, Math.floor((Date.now() - order.createdAt) / 60000));
  const slaTone =
    order.status === 'entregado' || order.status === 'cancelado'
      ? 'done'
      : elapsedMins >= 18
      ? 'urgent'
      : elapsedMins >= 10
      ? 'warn'
      : 'ok';

  const arrivalClock = new Date(order.createdAt).toLocaleTimeString('es-BO', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const mapUrl = isSafeHttpUrl(order.deliveryMapLink)
    ? order.deliveryMapLink!
    : order.deliveryCoords
    ? buildGoogleMapsLink(order.deliveryCoords.lat, order.deliveryCoords.lng)
    : '';

  const checkedSet = new Set(order.checkedLineIds ?? []);
  const totalPlatesCount = order.items.reduce((acc, i) => acc + i.qty, 0);
  const checkedLinesCount = order.items.filter((i) => checkedSet.has(i.lineId)).length;
  const allLinesChecked =
    order.items.length > 0 && checkedLinesCount === order.items.length;

  const isFromCaja = order.orderSource === 'caja';
  const isFromMesero = order.orderSource === 'mesero';
  const isPaymentVerified = isFromCaja || order.paymentStatus === 'verificado';

  const statusHeaderLabel =
    order.status === 'nuevo'
      ? 'NUEVA COMANDA'
      : order.status === 'preparando'
      ? 'EN COCINA / FUEGO'
      : order.status === 'listo'
      ? 'LISTA P/ DESPACHO'
      : order.status === 'entregado'
      ? 'DESPACHADA'
      : 'ANULADA';

  return (
    <article
      className={`comanda-slip status-${order.status}`}
      aria-label={`Comanda ${order.folio}`}
    >
      {/* Pinza superior estilo riel de cocina */}
      <div className="comanda-rail-bar">
        <span className="comanda-pin-hole" aria-hidden="true" />
        <span className="comanda-rail-status">{statusHeaderLabel}</span>
        <span className={`comanda-sla-pill sla-${slaTone}`}>
          <Clock size={11} />
          <span>{elapsedMins} min</span>
        </span>
      </div>

      <div className="comanda-paper-body">
        {/* Cabecera de Comanda: Folio gigante + Hora exacta */}
        <header className="comanda-header-row">
          <div>
            <span className="comanda-label-micro">ORDEN N°</span>
            <h4 className="comanda-folio-num">#{order.folio}</h4>
          </div>
          <div className="comanda-clock-box">
            <span className="comanda-label-micro">HORA</span>
            <strong className="comanda-clock-val">{arrivalClock}</strong>
          </div>
        </header>

        {/* Sello de Origen y Estado de Pago (CAJA POS vs MESERO SALÓN vs PEDIDO ONLINE) */}
        <div
          className={`comanda-origin-banner ${
            isPaymentVerified ? 'is-paid' : 'is-pending-pay'
          }`}
        >
          <span className="comanda-origin-left">
            {isFromCaja ? (
              <Calculator size={12} />
            ) : isFromMesero ? (
              <Utensils size={12} />
            ) : (
              <Globe size={12} />
            )}
            <span>
              {isFromCaja
                ? 'CAJA POS'
                : isFromMesero
                ? 'MESERO SALÓN'
                : 'PEDIDO WEB / QR'}
            </span>
          </span>
          <span className="comanda-origin-right">
            {isPaymentVerified
              ? 'PAGO VERIFICADO ✓'
              : order.modality === 'mesa'
              ? 'CUENTA ABIERTA MESA'
              : 'PAGO PENDIENTE CAJA'}
          </span>
        </div>

        {/* Sello de Canal (SALÓN MESA / PARA LLEVAR / DELIVERY) */}
        <div className={`comanda-channel-stamp mod-${order.modality}`}>
          <div className="comanda-channel-main">
            {order.modality === 'mesa' && <Utensils size={14} />}
            {order.modality === 'llevar' && <Store size={14} />}
            {order.modality === 'delivery' && <Bike size={14} />}
            <span>
              {order.modality === 'mesa'
                ? `SALÓN • MESA #${order.tableNumber ?? 1}`
                : order.modality === 'llevar'
                ? 'PARA LLEVAR'
                : 'DELIVERY DOMICILIO'}
            </span>
          </div>
          <span className="comanda-pay-stamp">
            {order.paymentMethod === 'qr' && order.paymentReceiptUrl
              ? 'QR C/ VOUCHER'
              : getPaymentLabel(order.paymentMethod).toUpperCase()}
          </span>
        </div>

        {/* Datos del cliente, hora de recojo y ubicación */}
        <div className="comanda-client-meta">
          <div className="comanda-client-line">
            <span className="comanda-meta-key">CLIENTE:</span>
            <strong>{order.customerName}</strong>
          </div>
          {order.customerPhone && (
            <div className="comanda-client-line">
              <Phone size={11} />
              <span>{order.customerPhone}</span>
            </div>
          )}
          {order.pickupTime && (
            <div className="comanda-pickup-callout">
              RECOJO: <strong>{order.pickupTime}</strong>
            </div>
          )}
          {order.deliveryAddress && (
            <p className="comanda-address-text">DIR: {order.deliveryAddress}</p>
          )}
          {mapUrl && (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="comanda-gps-pill"
            >
              <MapPin size={12} />
              <span>Abrir Pin Exacto en Google Maps ↗</span>
            </a>
          )}
        </div>

        <hr className="comanda-dashed-rule" />

        {/* Encabezado Tabla de Platos */}
        <div className="comanda-table-head">
          <span>CANT</span>
          <span>DETALLE DE PREPARACIÓN</span>
          <span>OK</span>
        </div>

        {/* Líneas de Platos (clic para tachar/marcar plato listo en cocina) */}
        <div className="comanda-lines">
          {order.items.map((item) => {
            const isChecked = checkedSet.has(item.lineId);
            const isSpicy = item.customization.preparation
              ?.toLowerCase()
              .includes('picante');
            const extraNames = item.customization.extraIds
              .map((id) => EXTRA_OPTIONS.find((e) => e.id === id)?.label)
              .filter(Boolean);

            return (
              <div
                key={item.lineId}
                className={`comanda-dish-block ${isChecked ? 'is-checked' : ''}`}
              >
                <button
                  type="button"
                  className="comanda-dish-tap"
                  onClick={() => onToggleLineCheck(order.id, item.lineId)}
                  title="Toca para marcar este plato como emplazado/listo"
                >
                  <span className="comanda-qty-box">{item.qty}×</span>

                  <div className="comanda-dish-main">
                    <span className="comanda-dish-name">{item.title}</span>

                    <div className="comanda-mods-list">
                      {item.customization.cut && (
                        <span className="comanda-mod-tag is-cut">
                          PRESA: <strong>{item.customization.cut}</strong>
                        </span>
                      )}
                      {item.customization.preparation && (
                        <span
                          className={`comanda-mod-tag ${
                            isSpicy ? 'is-spicy' : 'is-flavor'
                          }`}
                        >
                          {isSpicy && <Flame size={10} />}
                          SABOR: <strong>{item.customization.preparation}</strong>
                        </span>
                      )}
                      {item.customization.side && (
                        <span className="comanda-mod-tag">
                          GUARN: <strong>{item.customization.side}</strong>
                        </span>
                      )}
                      {item.customization.sauces.length > 0 && (
                        <span className="comanda-mod-line">
                          ▸ Salsas: {item.customization.sauces.join(', ')}
                        </span>
                      )}
                      {extraNames.length > 0 && (
                        <span className="comanda-mod-extra">
                          + EXTRA: {extraNames.join(', ')}
                        </span>
                      )}
                    </div>

                    {item.customization.note && (
                      <div className="comanda-chef-note">
                        ★ NOTA: {item.customization.note}
                      </div>
                    )}
                  </div>

                  <span
                    className={`comanda-check-box ${isChecked ? 'is-checked' : ''}`}
                    aria-hidden="true"
                  >
                    {isChecked && <Check size={13} strokeWidth={3} />}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {order.generalNote && (
          <div className="comanda-general-alert">
            ★ OBSERVACIÓN: {order.generalNote}
          </div>
        )}

        <hr className="comanda-dashed-rule" />

        {/* Resumen de piezas, comprobante QR y total */}
        <div className="comanda-summary-bar">
          <span className={`comanda-progress-txt ${allLinesChecked ? 'is-complete' : ''}`}>
            {allLinesChecked
              ? `✓ ${totalPlatesCount} ítems verificados`
              : `Ítems: ${checkedLinesCount}/${order.items.length} listos (${totalPlatesCount} uds.)`}
          </span>
          <strong className="comanda-total-bs">{formatBs(order.totalBs)}</strong>
        </div>

        {order.paymentReceiptUrl && (
          <button
            type="button"
            className="comanda-voucher-btn"
            onClick={() =>
              onPreviewReceipt({
                folio: order.folio,
                url: order.paymentReceiptUrl!,
                customerName: order.customerName,
                totalBs: order.totalBs,
              })
            }
          >
            <Eye size={14} />
            <span>Ver Comprobante de Pago QR</span>
          </button>
        )}

        {/* Controles operativos de cocina */}
        <div className="comanda-controls">
          <div className="comanda-primary-flow">
            {order.status === 'nuevo' && (
              <button
                type="button"
                className="comanda-flow-btn is-to-kitchen"
                onClick={() => onAdvanceStatus(order.id, 'preparando')}
              >
                <ChefHat size={15} />
                <span>ACEPTAR Y COCINAR</span>
              </button>
            )}

            {order.status === 'preparando' && (
              <>
                <button
                  type="button"
                  className="comanda-tool-icon"
                  title="Devolver a Nuevas"
                  onClick={() => onAdvanceStatus(order.id, 'nuevo')}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  className="comanda-flow-btn is-to-ready"
                  onClick={() => onAdvanceStatus(order.id, 'listo')}
                >
                  <BellRing size={15} />
                  <span>ORDEN LISTA</span>
                </button>
              </>
            )}

            {order.status === 'listo' && (
              <>
                <button
                  type="button"
                  className="comanda-tool-icon"
                  title="Devolver a Cocina"
                  onClick={() => onAdvanceStatus(order.id, 'preparando')}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  className="comanda-flow-btn is-to-deliver"
                  onClick={() => onAdvanceStatus(order.id, 'entregado')}
                >
                  <CheckCircle2 size={15} />
                  <span>DESPACHAR / ENTREGAR</span>
                </button>
              </>
            )}
          </div>

          <div className="comanda-utility-row">
            <button
              type="button"
              className="comanda-util-btn"
              title="Imprimir ticket térmico 80mm"
              onClick={() => printThermalTicket(order, tenant)}
            >
              <Printer size={13} />
              <span>Imprimir</span>
            </button>

            <a
              href={buildWhatsAppUrl(order, tenant)}
              target="_blank"
              rel="noopener noreferrer"
              className="comanda-util-btn is-wa"
              title="Contactar cliente por WhatsApp"
            >
              <MessageCircle size={13} />
              <span>WhatsApp</span>
            </a>

            {(order.status === 'nuevo' || order.status === 'preparando') && (
              <button
                type="button"
                className="comanda-util-btn is-cancel"
                title="Anular comanda"
                onClick={() => onAdvanceStatus(order.id, 'cancelado')}
              >
                <Ban size={13} />
                <span>Anular</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Corte dentado inferior estilo papel térmico de comanda */}
      <div className="comanda-serrated-edge" aria-hidden="true" />
    </article>
  );
}
