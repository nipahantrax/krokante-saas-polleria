import { FormEvent, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  QrCode,
  Sparkles,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { TenantConfig } from '../data/menuData';
import {
  buildReservationWhatsAppMessage,
  buildReservationWhatsAppUrl,
  ComputedTableLiveInfo,
  createTableReservation,
  findConflictingReservation,
  formatDateHuman,
  getLocalTodayISO,
  RESERVATION_TIME_SLOTS,
  sanitizeText,
  SavedCustomerProfile,
  saveCustomerProfile,
  TableReservation,
} from '../utils/tenantStore';

interface TableMapReservationModalProps {
  tenant: TenantConfig;
  liveTables: ComputedTableLiveInfo[];
  reservations: TableReservation[];
  currentTableNumber: number | null;
  initialMode?: 'walkin' | 'reserve';
  savedProfile: SavedCustomerProfile;
  onClose: () => void;
  onSelectWalkInTable: (tableNumber: number) => void;
  onReservationCreated: (res: TableReservation) => void;
  onToast: (msg: string) => void;
}

export function TableMapReservationModal({
  tenant,
  liveTables,
  reservations,
  currentTableNumber,
  initialMode = 'walkin',
  savedProfile,
  onClose,
  onSelectWalkInTable,
  onReservationCreated,
  onToast,
}: TableMapReservationModalProps) {
  const [tab, setTab] = useState<'walkin' | 'reserve'>(initialMode);

  // Estado para Reserva por Día, Hora, Personas y Mesa
  const todayISO = useMemo(() => getLocalTodayISO(0), []);
  const tomorrowISO = useMemo(() => getLocalTodayISO(1), []);
  const dayAfterISO = useMemo(() => getLocalTodayISO(2), []);

  const [resDate, setResDate] = useState<string>(todayISO);
  const [resTime, setResTime] = useState<string>('20:00');
  const [resGuests, setResGuests] = useState<number>(4);
  const [selectedResTable, setSelectedResTable] = useState<number | null>(null);

  const [customerName, setCustomerName] = useState(savedProfile.name);
  const [customerPhone, setCustomerPhone] = useState(savedProfile.phone);
  const [resNote, setResNote] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmedReservation, setConfirmedReservation] =
    useState<TableReservation | null>(null);

  const liveCounts = useMemo(() => {
    let free = 0;
    let occupied = 0;
    let reservedToday = 0;
    let disabled = 0;
    for (const info of liveTables) {
      if (info.liveState === 'libre') free++;
      else if (info.liveState === 'ocupada') occupied++;
      else if (info.liveState === 'reservada') reservedToday++;
      else disabled++;
    }
    return { free, occupied, reservedToday, disabled };
  }, [liveTables]);

  // Disponibilidad de cada mesa para la Fecha y Hora seleccionadas en la pestaña Reservar
  const reservationSlotTables = useMemo(() => {
    return liveTables.map(({ table }) => {
      const conflict = findConflictingReservation(
        table.number,
        resDate,
        resTime,
        reservations
      );
      const fitsCapacity = table.capacity >= resGuests;
      const available = table.enabled && !conflict;
      return {
        table,
        conflict,
        fitsCapacity,
        available,
      };
    });
  }, [liveTables, resDate, resGuests, resTime, reservations]);

  // Auto-seleccionar primera mesa disponible acorde a la capacidad
  const effectiveSelectedResTable = useMemo(() => {
    if (selectedResTable) {
      const found = reservationSlotTables.find(
        (item) => item.table.number === selectedResTable && item.available
      );
      if (found) return selectedResTable;
    }
    const ideal =
      reservationSlotTables.find((item) => item.available && item.fitsCapacity) ??
      reservationSlotTables.find((item) => item.available);
    return ideal?.table.number ?? null;
  }, [reservationSlotTables, selectedResTable]);

  const handleConfirmReservation = (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveSelectedResTable) {
      setFormError('No hay mesas habilitadas libres en ese horario. Prueba otra hora.');
      return;
    }
    const cleanName = sanitizeText(customerName.trim(), 50);
    const cleanPhone = sanitizeText(customerPhone.trim(), 20);
    if (!cleanName) {
      setFormError('Ingresa tu nombre para registrar la reserva.');
      return;
    }
    if (!cleanPhone) {
      setFormError('Ingresa tu número de celular / WhatsApp para confirmar la mesa.');
      return;
    }

    // Revalidar colisión justo antes de guardar
    const conflict = findConflictingReservation(
      effectiveSelectedResTable,
      resDate,
      resTime,
      reservations
    );
    if (conflict) {
      setFormError(
        `La Mesa #${effectiveSelectedResTable} acaba de reservarse a las ${conflict.timeSlot}. Elige otra mesa.`
      );
      return;
    }

    saveCustomerProfile({
      ...savedProfile,
      name: cleanName,
      phone: cleanPhone,
    });

    setFormError('');
    const created = createTableReservation(tenant.slug, {
      tableNumber: effectiveSelectedResTable,
      dateISO: resDate,
      timeSlot: resTime,
      guests: resGuests,
      customerName: cleanName,
      customerPhone: cleanPhone,
      note: sanitizeText(resNote.trim(), 100) || undefined,
    });

    setConfirmedReservation(created);
    onReservationCreated(created);
    window.open(
      buildReservationWhatsAppUrl(created, tenant),
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel is-wide-table-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Mesas en vivo y reservas de ${tenant.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grab-bar" />
        <div className="sheet-header">
          <div>
            <span className="eyebrow-tag">
              SALÓN EN VIVO • {tenant.name.toUpperCase()}
            </span>
            <h3 className="sheet-title">Mesas Habilitadas y Reservas</h3>
          </div>
          <button
            type="button"
            className="sheet-close-btn"
            aria-label="Cerrar plano de mesas"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Resumen en vivo de estados del salón */}
        <div className="live-floor-counters">
          <span className="floor-stat-pill is-free">
            <span className="floor-dot" /> {liveCounts.free} Libres ahora
          </span>
          <span className="floor-stat-pill is-reserved">
            <span className="floor-dot" /> {liveCounts.reservedToday} Reservadas hoy
          </span>
          <span className="floor-stat-pill is-occupied">
            <span className="floor-dot" /> {liveCounts.occupied} Ocupadas
          </span>
        </div>

        {/* Dos modos claros: 1) Ya estoy en el local (Cero filas) vs 2) Reservar por Día y Hora */}
        <div className="table-modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'walkin'}
            className={`table-modal-tab ${tab === 'walkin' ? 'is-active' : ''}`}
            onClick={() => {
              setTab('walkin');
              setConfirmedReservation(null);
            }}
          >
            <QrCode size={15} />
            <span>Estoy en el Local (Pedir sin Fila)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reserve'}
            className={`table-modal-tab ${tab === 'reserve' ? 'is-active' : ''}`}
            onClick={() => setTab('reserve')}
          >
            <CalendarDays size={15} />
            <span>Reservar por Día y Hora</span>
          </button>
        </div>

        {tab === 'walkin' ? (
          <div className="walkin-floor-section">
            <div className="walkin-explainer-box">
              <Sparkles size={16} />
              <p>
                <strong>¿Ya llegaste a {tenant.name}?</strong> Siéntate en cualquier mesa{' '}
                <strong>Libre</strong>, escanea su QR o selecciónala aquí abajo para abrir
                el menú en tu mesa y enviar tu pedido directo a cocina{' '}
                <strong>sin hacer fila en caja</strong>.
              </p>
            </div>

            <div className="floor-plan-grid">
              {liveTables.map((info) => {
                const { table, liveState, activeOrder, nextTodayReservation } = info;
                const isCurrent = currentTableNumber === table.number;
                const canSitNow = liveState === 'libre' || liveState === 'reservada' || isCurrent;

                return (
                  <button
                    key={table.number}
                    type="button"
                    disabled={!canSitNow}
                    className={`floor-table-card state-${liveState} ${
                      isCurrent ? 'is-my-table' : ''
                    }`}
                    onClick={() => {
                      onSelectWalkInTable(table.number);
                      onClose();
                    }}
                  >
                    <div className="floor-table-top">
                      <strong className="floor-table-num">Mesa #{table.number}</strong>
                      <span className={`floor-state-badge state-${liveState}`}>
                        {isCurrent
                          ? 'TU MESA ✓'
                          : liveState === 'libre'
                          ? 'LIBRE'
                          : liveState === 'ocupada'
                          ? 'OCUPADA'
                          : liveState === 'reservada'
                          ? `RES. ${nextTodayReservation?.timeSlot}`
                          : 'CERRADA'}
                      </span>
                    </div>

                    <div className="floor-table-meta">
                      <span>
                        <Users size={12} /> Hasta {table.capacity} pers.
                      </span>
                      <small>{table.zone}</small>
                    </div>

                    <div className="floor-table-cta">
                      {!table.enabled ? (
                        <span>Mesa no habilitada</span>
                      ) : liveState === 'ocupada' && !isCurrent ? (
                        <span>
                          En atención {activeOrder ? `(${activeOrder.folio})` : ''}
                        </span>
                      ) : isCurrent ? (
                        <span className="is-highlight">Seguir pidiendo en Mesa #{table.number} →</span>
                      ) : (
                        <span className="is-highlight">
                          <Utensils size={12} /> Abrir Menú en Mesa #{table.number} →
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : confirmedReservation ? (
          /* Ticket de Reserva Confirmada */
          <div className="reservation-success-box">
            <div className="res-success-badge">
              <CheckCircle2 size={28} />
              <div>
                <span className="eyebrow-tag">RESERVA REGISTRADA EN VIVO</span>
                <h4>
                  Código #{confirmedReservation.code} • Mesa #
                  {confirmedReservation.tableNumber}
                </h4>
              </div>
            </div>

            <div className="res-ticket-details">
              <div>
                <span>Restaurante:</span>
                <strong>{tenant.name}</strong>
              </div>
              <div>
                <span>Fecha y Hora:</span>
                <strong>
                  {formatDateHuman(confirmedReservation.dateISO)} a las{' '}
                  {confirmedReservation.timeSlot} hrs
                </strong>
              </div>
              <div>
                <span>Mesa y Personas:</span>
                <strong>
                  Mesa #{confirmedReservation.tableNumber} ({confirmedReservation.guests}{' '}
                  personas)
                </strong>
              </div>
              <div>
                <span>A nombre de:</span>
                <strong>
                  {confirmedReservation.customerName} ({confirmedReservation.customerPhone})
                </strong>
              </div>
            </div>

            <p className="customizer-desc">
              Tu mesa ya figura como <strong>Reservada</strong> en el sistema en vivo de{' '}
              <strong>{tenant.name}</strong>. Al llegar al local solo siéntate en tu{' '}
              <strong>Mesa #{confirmedReservation.tableNumber}</strong> y escanea su QR
              para pedir sin fila.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a
                href={buildReservationWhatsAppUrl(confirmedReservation, tenant)}
                target="_blank"
                rel="noopener noreferrer"
                className="checkout-primary-btn is-whatsapp"
              >
                <MessageCircle size={18} />
                <span>Enviar Confirmación por WhatsApp ({tenant.whatsappLocal})</span>
              </a>

              <button
                type="button"
                className="secondary-warm-btn"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    buildReservationWhatsAppMessage(confirmedReservation, tenant)
                  );
                  onToast('Comprobante de reserva copiado');
                }}
              >
                <Copy size={14} /> Copiar Comprobante de Reserva
              </button>
            </div>
          </div>
        ) : (
          /* Formulario Interactivo de Reserva por Día, Hora, Personas y Mesa */
          <form className="reserve-form-stack" onSubmit={handleConfirmReservation}>
            <div className="checkout-form-card" style={{ marginTop: 0 }}>
              <span className="eyebrow-tag">1. ELIGE DÍA, HORA Y PERSONAS</span>

              {/* Atajos rápidos de día + Selector de calendario */}
              <div className="res-date-row">
                <div className="choice-chips-wrap">
                  {[
                    { iso: todayISO, label: 'Hoy' },
                    { iso: tomorrowISO, label: 'Mañana' },
                    { iso: dayAfterISO, label: 'Pasado mañana' },
                  ].map((d) => (
                    <button
                      key={d.iso}
                      type="button"
                      className={`choice-chip ${resDate === d.iso ? 'is-selected' : ''}`}
                      onClick={() => setResDate(d.iso)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                <input
                  type="date"
                  aria-label="Fecha de reserva"
                  className="form-text-input res-date-input"
                  min={todayISO}
                  value={resDate}
                  onChange={(e) => setResDate(e.target.value || todayISO)}
                  required
                />
              </div>

              {/* Cantidad de personas */}
              <div className="res-guests-row">
                <span className="res-sublabel">
                  <Users size={13} /> Cantidad de personas:
                </span>
                <div className="choice-chips-wrap">
                  {[2, 4, 6, 8].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`choice-chip ${resGuests === num ? 'is-selected' : ''}`}
                      onClick={() => setResGuests(num)}
                    >
                      {num === 8 ? '8+ pers.' : `${num} pers.`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bloques de Hora */}
              <div>
                <span className="res-sublabel">
                  <Clock size={13} /> Hora de llegada:
                </span>
                <div className="res-timeslots-grid">
                  {RESERVATION_TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`time-slot-pill ${resTime === slot ? 'is-selected' : ''}`}
                      onClick={() => setResTime(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Selección Visual de Mesa Habilitada para ese Día y Hora */}
            <div className="checkout-form-card" style={{ marginTop: 0 }}>
              <span className="eyebrow-tag">
                2. ELIGE TU MESA HABILITADA PARA {formatDateHuman(resDate).toUpperCase()}{' '}
                A LAS {resTime}
              </span>

              <div className="floor-plan-grid is-compact">
                {reservationSlotTables.map(({ table, conflict, fitsCapacity, available }) => {
                  const selected = effectiveSelectedResTable === table.number;
                  return (
                    <button
                      key={table.number}
                      type="button"
                      disabled={!available}
                      className={`floor-table-card ${
                        !table.enabled
                          ? 'state-deshabilitada'
                          : conflict
                          ? 'state-reservada'
                          : 'state-libre'
                      } ${selected ? 'is-my-table' : ''}`}
                      onClick={() => setSelectedResTable(table.number)}
                    >
                      <div className="floor-table-top">
                        <strong className="floor-table-num">Mesa #{table.number}</strong>
                        <span
                          className={`floor-state-badge ${
                            selected
                              ? 'state-selected'
                              : !table.enabled
                              ? 'state-deshabilitada'
                              : conflict
                              ? 'state-reservada'
                              : 'state-libre'
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check size={11} /> ELEGIDA
                            </>
                          ) : !table.enabled ? (
                            'NO HABILITADA'
                          ) : conflict ? (
                            `OCUPADA ${conflict.timeSlot}`
                          ) : (
                            'DISPONIBLE'
                          )}
                        </span>
                      </div>

                      <div className="floor-table-meta">
                        <span>
                          {table.capacity} pers.{' '}
                          {fitsCapacity && available ? '• Ideal' : ''}
                        </span>
                        <small>{table.zone}</small>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Datos de Contacto del Cliente */}
            <div className="checkout-form-card" style={{ marginTop: 0 }}>
              <span className="eyebrow-tag">3. DATOS PARA GUARDAR TU MESA</span>
              <div className="checkout-grid-2">
                <label className="form-field-label">
                  <span>Tu Nombre Completo *</span>
                  <input
                    type="text"
                    className="form-text-input"
                    placeholder="Ej. Carla Gutiérrez"
                    value={customerName}
                    maxLength={50}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                  />
                </label>

                <label className="form-field-label">
                  <span>Celular / WhatsApp *</span>
                  <input
                    type="tel"
                    className="form-text-input"
                    placeholder="Ej. 76264631"
                    value={customerPhone}
                    maxLength={15}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                  />
                </label>
              </div>

              <label className="form-field-label">
                <span>Ocasión o pedido anticipado (opcional)</span>
                <input
                  type="text"
                  className="form-text-input"
                  placeholder="Ej. Cumpleaños, silla para bebé, tener lista 1 Cubeta..."
                  value={resNote}
                  maxLength={95}
                  onChange={(e) => setResNote(e.target.value)}
                />
              </label>
            </div>

            {formError && <p className="pin-error-msg">{formError}</p>}

            <button
              type="submit"
              className="checkout-primary-btn is-whatsapp"
              disabled={!effectiveSelectedResTable}
            >
              <CalendarDays size={18} />
              <span>
                {effectiveSelectedResTable
                  ? `Confirmar Reserva Mesa #${effectiveSelectedResTable} • ${resTime} hrs`
                  : 'Sin mesas disponibles en este horario'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
