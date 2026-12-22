import { FormEvent, useMemo, useState } from 'react';
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Plus,
  Power,
  QrCode,
  Users,
  Utensils,
} from 'lucide-react';
import { TenantConfig } from '../data/menuData';
import {
  buildTenantUrl,
  computeLiveTablesOverview,
  createTableReservation,
  findConflictingReservation,
  formatDateHuman,
  getLocalTodayISO,
  OrderRecord,
  RESERVATION_TIME_SLOTS,
  ReservationStatus,
  RestaurantTable,
  sanitizeText,
  TableReservation,
  toggleTenantTableEnabled,
  updateOrderStatus,
  updateReservationStatus,
  updateTenantTableConfig,
} from '../utils/tenantStore';

interface LiveTablesManagerViewProps {
  tenant: TenantConfig;
  tables: RestaurantTable[];
  orders: OrderRecord[];
  reservations: TableReservation[];
  onDataChanged: () => void;
  onOpenPosForTable: (tableNumber: number) => void;
  onNotify: (msg: string) => void;
}

export function LiveTablesManagerView({
  tenant,
  tables,
  orders,
  reservations,
  onDataChanged,
  onOpenPosForTable,
  onNotify,
}: LiveTablesManagerViewProps) {
  const todayISO = useMemo(() => getLocalTodayISO(0), []);
  const [resFilter, setResFilter] = useState<'hoy' | 'activas' | 'todas'>('activas');
  const [showNewResForm, setShowNewResForm] = useState(false);

  // Formulario rápido para reserva telefónica o presencial desde Caja
  const [newDate, setNewDate] = useState(todayISO);
  const [newTime, setNewTime] = useState('20:00');
  const [newGuests, setNewGuests] = useState(4);
  const [newTable, setNewTable] = useState(1);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNote, setNewNote] = useState('');

  const liveOverview = useMemo(
    () => computeLiveTablesOverview(tables, orders, reservations),
    [orders, reservations, tables]
  );

  const counts = useMemo(() => {
    let free = 0;
    let occupied = 0;
    let reserved = 0;
    let disabled = 0;
    for (const item of liveOverview) {
      if (item.liveState === 'libre') free++;
      else if (item.liveState === 'ocupada') occupied++;
      else if (item.liveState === 'reservada') reserved++;
      else disabled++;
    }
    return { free, occupied, reserved, disabled };
  }, [liveOverview]);

  const filteredReservations = useMemo(() => {
    const sorted = [...reservations].sort((a, b) =>
      `${a.dateISO} ${a.timeSlot}`.localeCompare(`${b.dateISO} ${b.timeSlot}`)
    );
    if (resFilter === 'hoy') {
      return sorted.filter(
        (r) => r.dateISO === todayISO && r.status !== 'cancelada'
      );
    }
    if (resFilter === 'activas') {
      return sorted.filter(
        (r) => r.status === 'confirmada' || r.status === 'en_mesa'
      );
    }
    return sorted;
  }, [resFilter, reservations, todayISO]);

  const handleToggleEnabled = (tableNum: number, currentlyEnabled: boolean) => {
    toggleTenantTableEnabled(tenant.slug, tableNum, tenant.tableCount);
    onDataChanged();
    onNotify(
      currentlyEnabled
        ? `Mesa #${tableNum} deshabilitada en vivo`
        : `Mesa #${tableNum} habilitada en vivo`
    );
  };

  const handleCycleCapacity = (table: RestaurantTable) => {
    const steps = [2, 4, 6, 8];
    const nextCap = steps[(steps.indexOf(table.capacity) + 1) % steps.length] || 4;
    updateTenantTableConfig(
      tenant.slug,
      table.number,
      { capacity: nextCap },
      tenant.tableCount
    );
    onDataChanged();
    onNotify(`Mesa #${table.number} ajustada a ${nextCap} personas`);
  };

  const handleToggleManualOccupancy = (
    table: RestaurantTable,
    activeOrder: OrderRecord | null,
    seatedRes: TableReservation | null
  ) => {
    if (activeOrder) {
      updateOrderStatus(tenant.slug, activeOrder.id, 'entregado');
    }
    if (seatedRes) {
      updateReservationStatus(tenant.slug, seatedRes.id, 'completada');
    }
    const isCurrentlyOccupied =
      Boolean(activeOrder) || Boolean(seatedRes) || table.manualState === 'ocupada';

    updateTenantTableConfig(
      tenant.slug,
      table.number,
      { manualState: isCurrentlyOccupied ? 'auto' : 'ocupada' },
      tenant.tableCount
    );
    onDataChanged();
    onNotify(
      isCurrentlyOccupied
        ? `Mesa #${table.number} liberada y lista para nuevos clientes`
        : `Mesa #${table.number} marcada como Ocupada en vivo`
    );
  };

  const handleChangeReservationStatus = (
    res: TableReservation,
    next: ReservationStatus
  ) => {
    updateReservationStatus(tenant.slug, res.id, next);
    onDataChanged();
    const msg =
      next === 'en_mesa'
        ? `Cliente sentado en Mesa #${res.tableNumber} (en vivo)`
        : next === 'completada'
        ? `Reserva #${res.code} finalizada y Mesa #${res.tableNumber} libre`
        : next === 'cancelada'
        ? `Reserva #${res.code} cancelada (horario liberado)`
        : `Reserva #${res.code} reactivada`;
    onNotify(msg);
  };

  const handleCreateStaffReservation = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(newName.trim(), 50);
    if (!cleanName) {
      onNotify('Escribe el nombre del cliente para la reserva');
      return;
    }
    const conflict = findConflictingReservation(
      newTable,
      newDate,
      newTime,
      reservations
    );
    if (conflict) {
      onNotify(
        `Mesa #${newTable} ya tiene la reserva #${conflict.code} a las ${conflict.timeSlot}`
      );
      return;
    }
    const created = createTableReservation(tenant.slug, {
      tableNumber: newTable,
      dateISO: newDate,
      timeSlot: newTime,
      guests: newGuests,
      customerName: cleanName,
      customerPhone: sanitizeText(newPhone.trim(), 20),
      note: sanitizeText(newNote.trim(), 90) || undefined,
    });
    setNewName('');
    setNewPhone('');
    setNewNote('');
    setShowNewResForm(false);
    onDataChanged();
    onNotify(`Reserva #${created.code} registrada para Mesa #${created.tableNumber}`);
  };

  const buildClientResWhatsApp = (res: TableReservation): string => {
    const digits = res.customerPhone.replace(/\D/g, '');
    const fullPhone = digits
      ? digits.startsWith('591')
        ? digits
        : `591${digits}`
      : `${tenant.countryPrefix}${tenant.whatsappLocal}`;
    const text = `Hola ${res.customerName}, te escribimos de *${
      tenant.name
    }*. Tu reserva *#${res.code}* para la *Mesa #${
      res.tableNumber
    }* (${formatDateHuman(res.dateISO)} a las *${res.timeSlot} hrs*, ${
      res.guests
    } personas) está *CONFIRMADA*. Al llegar puedes escanear el QR de tu mesa para pedir sin fila.`;
    return `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="tables-manager-stack">
      {/* Cabecera en vivo del Salón */}
      <div className="online-inbox-header">
        <div>
          <span className="eyebrow-tag">
            CONTROL DE SALÓN EN VIVO • {tenant.name.toUpperCase()}
          </span>
          <h3 className="sheet-title">
            Mapa de Mesas Habilitadas, QR Sin Filas y Reservas
          </h3>
          <p className="customizer-desc">
            Habilita o libera mesas en 1 clic. Cuando un cliente escanea el QR de su
            mesa (ej. <strong>Mesa #1</strong>), se marca ocupada automáticamente y su
            pedido entra directo a Cocina sin hacer fila en Caja.
          </p>
        </div>

        <div className="live-floor-counters">
          <span className="floor-stat-pill is-free">
            <span className="floor-dot" /> {counts.free} Libres
          </span>
          <span className="floor-stat-pill is-reserved">
            <span className="floor-dot" /> {counts.reserved} Reservadas hoy
          </span>
          <span className="floor-stat-pill is-occupied">
            <span className="floor-dot" /> {counts.occupied} Ocupadas
          </span>
          {counts.disabled > 0 && (
            <span className="floor-stat-pill is-disabled">
              {counts.disabled} Deshabilitadas
            </span>
          )}
        </div>
      </div>

      {/* Grilla de Mesas del Negocio con Controles en Vivo */}
      <div className="staff-tables-grid">
        {liveOverview.map((info) => {
          const {
            table,
            liveState,
            activeOrder,
            activeSeatedReservation,
            nextTodayReservation,
          } = info;
          const qrTableUrl = buildTenantUrl(tenant.slug, table.number);

          return (
            <article
              key={table.number}
              className={`staff-table-card state-${liveState}`}
            >
              <div className="staff-table-head">
                <div>
                  <h4>Mesa #{table.number}</h4>
                  <small>{table.zone}</small>
                </div>

                <span className={`floor-state-badge state-${liveState}`}>
                  {liveState === 'libre'
                    ? 'LIBRE'
                    : liveState === 'ocupada'
                    ? 'OCUPADA'
                    : liveState === 'reservada'
                    ? `RES. ${nextTodayReservation?.timeSlot}`
                    : 'DESHABILITADA'}
                </span>
              </div>

              <div className="staff-table-status-detail">
                {activeOrder ? (
                  <p>
                    Orden activa: <strong>#{activeOrder.folio}</strong> (
                    {activeOrder.customerName})
                  </p>
                ) : activeSeatedReservation ? (
                  <p>
                    Reserva en mesa: <strong>{activeSeatedReservation.customerName}</strong>{' '}
                    (#{activeSeatedReservation.code})
                  </p>
                ) : nextTodayReservation ? (
                  <p>
                    Reservada hoy <strong>{nextTodayReservation.timeSlot} hrs</strong> —{' '}
                    {nextTodayReservation.customerName} ({nextTodayReservation.guests}p)
                  </p>
                ) : !table.enabled ? (
                  <p>Cerrada temporalmente para clientes</p>
                ) : (
                  <p>Habilitada para escaneo QR o reserva</p>
                )}
              </div>

              <div className="staff-table-actions">
                <button
                  type="button"
                  className="staff-tbl-btn is-pos"
                  disabled={!table.enabled}
                  onClick={() => onOpenPosForTable(table.number)}
                >
                  <Utensils size={12} /> Pedido POS
                </button>

                <button
                  type="button"
                  className="staff-tbl-btn"
                  disabled={!table.enabled}
                  onClick={() =>
                    handleToggleManualOccupancy(
                      table,
                      activeOrder,
                      activeSeatedReservation
                    )
                  }
                >
                  {liveState === 'ocupada' ? 'Liberar Mesa' : 'Marcar Ocupada'}
                </button>

                <button
                  type="button"
                  className="staff-tbl-btn"
                  title="Cambiar capacidad de personas"
                  onClick={() => handleCycleCapacity(table)}
                >
                  <Users size={12} /> {table.capacity}p
                </button>

                <button
                  type="button"
                  className={`staff-tbl-btn ${
                    table.enabled ? 'is-disable' : 'is-enable'
                  }`}
                  onClick={() => handleToggleEnabled(table.number, table.enabled)}
                >
                  <Power size={12} />
                  <span>{table.enabled ? 'Deshabilitar' : 'Habilitar'}</span>
                </button>

                <a
                  href={qrTableUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="staff-tbl-btn is-qr-link"
                  title={`Simular escaneo QR de Mesa #${table.number}`}
                >
                  <QrCode size={12} /> Abrir QR Mesa #{table.number} <ExternalLink size={11} />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {/* Agenda de Reservas por Día y Hora */}
      <div className="online-inbox-header">
        <div>
          <span className="eyebrow-tag">AGENDA DE RESERVAS POR DÍA Y HORA</span>
          <h3 className="sheet-title">Reservas Registradas ({filteredReservations.length})</h3>
        </div>

        <div className="choice-chips-wrap">
          <button
            type="button"
            className={`choice-chip ${resFilter === 'activas' ? 'is-selected' : ''}`}
            onClick={() => setResFilter('activas')}
          >
            Activas / Próximas
          </button>
          <button
            type="button"
            className={`choice-chip ${resFilter === 'hoy' ? 'is-selected' : ''}`}
            onClick={() => setResFilter('hoy')}
          >
            Solo Hoy
          </button>
          <button
            type="button"
            className={`choice-chip ${resFilter === 'todas' ? 'is-selected' : ''}`}
            onClick={() => setResFilter('todas')}
          >
            Historial Completo
          </button>
          <button
            type="button"
            className="secondary-warm-btn"
            onClick={() => setShowNewResForm((v) => !v)}
          >
            <Plus size={14} /> {showNewResForm ? 'Cerrar Formulario' : 'Nueva Reserva'}
          </button>
        </div>
      </div>

      {showNewResForm && (
        <form className="whatsapp-config-card" onSubmit={handleCreateStaffReservation}>
          <span className="eyebrow-tag">REGISTRAR RESERVA TELEFÓNICA O PRESENCIAL</span>
          <div className="checkout-grid-2">
            <label className="form-field-label">
              <span>Fecha</span>
              <input
                type="date"
                className="form-text-input"
                min={todayISO}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
            </label>

            <label className="form-field-label">
              <span>Hora</span>
              <select
                className="form-text-input"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
              >
                {RESERVATION_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot} hrs
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="checkout-grid-2">
            <label className="form-field-label">
              <span>Mesa asignada</span>
              <select
                className="form-text-input"
                value={newTable}
                onChange={(e) => setNewTable(Number(e.target.value))}
              >
                {tables
                  .filter((t) => t.enabled)
                  .map((t) => (
                    <option key={t.number} value={t.number}>
                      Mesa #{t.number} ({t.capacity} pers. • {t.zone})
                    </option>
                  ))}
              </select>
            </label>

            <label className="form-field-label">
              <span>N° de personas</span>
              <select
                className="form-text-input"
                value={newGuests}
                onChange={(e) => setNewGuests(Number(e.target.value))}
              >
                {[2, 3, 4, 5, 6, 8, 10].map((g) => (
                  <option key={g} value={g}>
                    {g} personas
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="checkout-grid-2">
            <label className="form-field-label">
              <span>Nombre del cliente *</span>
              <input
                type="text"
                className="form-text-input"
                placeholder="Ej. Familia Torrez"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </label>

            <label className="form-field-label">
              <span>Celular WhatsApp</span>
              <input
                type="tel"
                className="form-text-input"
                placeholder="Ej. 76264631"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </label>
          </div>

          <label className="form-field-label">
            <span>Nota (opcional)</span>
            <input
              type="text"
              className="form-text-input"
              placeholder="Ej. Cumpleaños, terraza..."
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
            />
          </label>

          <button type="submit" className="checkout-primary-btn">
            Guardar Reserva en Vivo
          </button>
        </form>
      )}

      {filteredReservations.length === 0 ? (
        <div className="empty-state-card">
          <p className="empty-state-title">No hay reservas en este filtro</p>
          <p className="empty-state-desc">
            Las reservas creadas por los clientes desde el menú público aparecerán aquí
            en tiempo real.
          </p>
        </div>
      ) : (
        <div className="online-payments-grid">
          {filteredReservations.map((res) => (
            <article
              key={res.id}
              className={`online-pay-card ${
                res.status === 'en_mesa' ? 'is-verified' : ''
              }`}
            >
              <div className="online-pay-top">
                <div>
                  <span className="online-folio-badge">
                    Mesa #{res.tableNumber} • #{res.code}
                  </span>
                </div>
                <span
                  className={`online-pay-status-pill ${
                    res.status === 'en_mesa' || res.status === 'completada'
                      ? 'is-ok'
                      : 'is-wait'
                  }`}
                >
                  {res.status === 'confirmada'
                    ? 'CONFIRMADA'
                    : res.status === 'en_mesa'
                    ? 'SENTADOS EN MESA'
                    : res.status === 'completada'
                    ? 'FINALIZADA'
                    : 'CANCELADA'}
                </span>
              </div>

              <div className="online-pay-client">
                <div>
                  <CalendarDays size={14} />
                  <strong>{formatDateHuman(res.dateISO)}</strong>
                  <span>•</span>
                  <Clock size={13} />
                  <strong>{res.timeSlot} hrs</strong>
                  <span>• {res.guests} pers.</span>
                </div>

                <div>
                  <strong>{res.customerName}</strong>
                  {res.customerPhone && <span>• Cel: {res.customerPhone}</span>}
                </div>

                {res.note && <p className="online-pay-address">Nota: {res.note}</p>}
              </div>

              <div className="online-pay-footer">
                <div className="online-pay-actions">
                  {res.status === 'confirmada' && (
                    <button
                      type="button"
                      className="verify-pay-confirm-btn"
                      onClick={() => handleChangeReservationStatus(res, 'en_mesa')}
                    >
                      <CheckCircle2 size={14} /> Cliente Llegó (Sentar)
                    </button>
                  )}

                  {res.status === 'en_mesa' && (
                    <>
                      <button
                        type="button"
                        className="verify-pay-confirm-btn"
                        onClick={() => onOpenPosForTable(res.tableNumber)}
                      >
                        <Utensils size={14} /> Tomar Pedido
                      </button>
                      <button
                        type="button"
                        className="secondary-warm-btn"
                        onClick={() => handleChangeReservationStatus(res, 'completada')}
                      >
                        Liberar Mesa
                      </button>
                    </>
                  )}

                  <a
                    href={buildClientResWhatsApp(res)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="comanda-util-btn is-wa"
                    style={{ minHeight: 36, padding: '0 10px' }}
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>

                  {(res.status === 'confirmada' || res.status === 'en_mesa') && (
                    <button
                      type="button"
                      className="comanda-util-btn is-cancel"
                      style={{ minHeight: 36, padding: '0 10px' }}
                      onClick={() => handleChangeReservationStatus(res, 'cancelada')}
                    >
                      <Ban size={13} /> Cancelar
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
