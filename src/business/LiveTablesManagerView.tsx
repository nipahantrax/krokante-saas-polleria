import { FormEvent, useMemo, useState } from 'react';
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock,
  MessageCircle,
  Plus,
  Utensils,
} from 'lucide-react';
import { ShowroomFloorView } from '../components/ShowroomFloorView';
import { TenantConfig } from '../data/menuData';
import {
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
  TableServiceCall,
  updateReservationStatus,
} from '../utils/tenantStore';

interface LiveTablesManagerViewProps {
  tenant: TenantConfig;
  tables: RestaurantTable[];
  orders: OrderRecord[];
  reservations: TableReservation[];
  tableCalls?: TableServiceCall[];
  onDataChanged: () => void;
  onOpenPosForTable: (tableNumber: number) => void;
  onNotify: (msg: string) => void;
}

export function LiveTablesManagerView({
  tenant,
  tables,
  orders,
  reservations,
  tableCalls = [],
  onDataChanged,
  onOpenPosForTable,
  onNotify,
}: LiveTablesManagerViewProps) {
  const todayISO = useMemo(() => getLocalTodayISO(0), []);
  const [resFilter, setResFilter] = useState<'hoy' | 'activas' | 'todas'>('activas');
  const [showNewResForm, setShowNewResForm] = useState(false);

  const [newDate, setNewDate] = useState(todayISO);
  const [newTime, setNewTime] = useState('20:00');
  const [newGuests, setNewGuests] = useState(4);
  const [newTable, setNewTable] = useState(1);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNote, setNewNote] = useState('');

  const liveOverview = useMemo(
    () => computeLiveTablesOverview(tables, orders, reservations, tableCalls),
    [orders, reservations, tableCalls, tables]
  );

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
      {/* Showroom Interactivo 2.5D en Caja POS (arrastrar, añadir, quitar, habilitar o tomar pedido) */}
      <ShowroomFloorView
        tenant={tenant}
        liveTables={liveOverview}
        reservations={reservations}
        isStaffContext
        onSelectTableForMenu={onOpenPosForTable}
        onTablesMutated={onDataChanged}
        onReservationCreated={() => onDataChanged()}
        onNotify={onNotify}
      />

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
            Las reservas creadas por los clientes desde el Showroom aparecerán aquí en
            tiempo real.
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
