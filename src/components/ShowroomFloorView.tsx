import { FormEvent, PointerEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bike,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Move,
  Pencil,
  Plus,
  Power,
  QrCode,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import { formatBs, TenantConfig } from '../data/menuData';
import {
  addTenantShowroomTable,
  buildReservationWhatsAppMessage,
  buildReservationWhatsAppUrl,
  ComputedTableLiveInfo,
  createTableReservation,
  findConflictingReservation,
  formatDateHuman,
  getLocalTodayISO,
  moveTenantShowroomTable,
  OrderRecord,
  removeTenantShowroomTable,
  RESERVATION_TIME_SLOTS,
  resetTenantShowroomLayout,
  RestaurantTable,
  sanitizeText,
  SavedCustomerProfile,
  saveCustomerProfile,
  TableReservation,
  TableShape,
  TableZone,
  toggleTenantTableEnabled,
  updateOrderStatus,
  updateReservationStatus,
  updateTenantTableConfig,
} from '../utils/tenantStore';

type ShowroomActionMode = 'select' | 'edit' | 'reserve';

interface ShowroomFloorViewProps {
  tenant: TenantConfig;
  liveTables: ComputedTableLiveInfo[];
  reservations: TableReservation[];
  currentTableNumber?: number | null;
  savedProfile?: SavedCustomerProfile;
  isStaffContext?: boolean;
  onSelectTableForMenu: (tableNumber: number) => void;
  onSkipToTakeoutOrDelivery?: (mode: 'llevar' | 'delivery') => void;
  onTablesMutated: () => void;
  onReservationCreated?: (res: TableReservation) => void;
  onNotify: (msg: string) => void;
}

interface ChairSpec {
  id: string;
  side: 'top' | 'bottom' | 'left' | 'right' | 'angle';
  style: React.CSSProperties;
}

function buildChairPositions(
  shape: TableShape,
  capacity: number,
  rotation: 0 | 90
): ChairSpec[] {
  const chairs: ChairSpec[] = [];
  if (shape === 'round') {
    const count = Math.min(8, Math.max(2, capacity));
    for (let i = 0; i < count; i++) {
      const angleDeg = (360 / count) * i - 90;
      const rad = (angleDeg * Math.PI) / 180;
      const radiusPct = 62;
      const cx = 50 + Math.cos(rad) * radiusPct;
      const cy = 50 + Math.sin(rad) * radiusPct;
      chairs.push({
        id: `c-${i}`,
        side: 'angle',
        style: {
          left: `${cx}%`,
          top: `${cy}%`,
          transform: `translate(-50%, -50%) rotate(${angleDeg + 90}deg)`,
        },
      });
    }
    return chairs;
  }

  // Mesas cuadradas o rectangulares (con soporte de rotación 0° o 90°)
  const isVertical = rotation === 90;
  const count = Math.min(8, Math.max(2, capacity));

  if (count <= 2) {
    if (!isVertical) {
      chairs.push(
        { id: 't1', side: 'top', style: { left: '50%', top: '-17%' } },
        { id: 'b1', side: 'bottom', style: { left: '50%', bottom: '-17%' } }
      );
    } else {
      chairs.push(
        { id: 'l1', side: 'left', style: { left: '-17%', top: '50%' } },
        { id: 'r1', side: 'right', style: { right: '-17%', top: '50%' } }
      );
    }
    return chairs;
  }

  if (count <= 4 && shape === 'square') {
    chairs.push(
      { id: 't1', side: 'top', style: { left: '50%', top: '-17%' } },
      { id: 'b1', side: 'bottom', style: { left: '50%', bottom: '-17%' } },
      { id: 'l1', side: 'left', style: { left: '-17%', top: '50%' } },
      { id: 'r1', side: 'right', style: { right: '-17%', top: '50%' } }
    );
    return chairs;
  }

  // Rectangular de 4, 6 u 8 sillas
  const perLongSide = count >= 8 ? 3 : count >= 6 ? 2 : 2;
  const hasEndChairs = count === 6 || count === 8;

  for (let i = 0; i < perLongSide; i++) {
    const pct =
      perLongSide === 2
        ? i === 0
          ? 30
          : 70
        : i === 0
        ? 22
        : i === 1
        ? 50
        : 78;
    if (!isVertical) {
      chairs.push(
        { id: `t-${i}`, side: 'top', style: { left: `${pct}%`, top: '-18%' } },
        { id: `b-${i}`, side: 'bottom', style: { left: `${pct}%`, bottom: '-18%' } }
      );
    } else {
      chairs.push(
        { id: `l-${i}`, side: 'left', style: { left: '-18%', top: `${pct}%` } },
        { id: `r-${i}`, side: 'right', style: { right: '-18%', top: `${pct}%` } }
      );
    }
  }

  if (hasEndChairs) {
    if (!isVertical) {
      chairs.push(
        { id: 'end-l', side: 'left', style: { left: '-13%', top: '50%' } },
        { id: 'end-r', side: 'right', style: { right: '-13%', top: '50%' } }
      );
    } else {
      chairs.push(
        { id: 'end-t', side: 'top', style: { left: '50%', top: '-13%' } },
        { id: 'end-b', side: 'bottom', style: { left: '50%', bottom: '-13%' } }
      );
    }
  }

  return chairs;
}

export function ShowroomFloorView({
  tenant,
  liveTables,
  reservations,
  currentTableNumber = null,
  savedProfile = { name: '', phone: '', address: '', mapLink: '' },
  isStaffContext = false,
  onSelectTableForMenu,
  onSkipToTakeoutOrDelivery,
  onTablesMutated,
  onReservationCreated,
  onNotify,
}: ShowroomFloorViewProps) {
  const [mode, setMode] = useState<ShowroomActionMode>('select');
  const [editingTableNum, setEditingTableNum] = useState<number | null>(
    liveTables[0]?.table.number ?? 1
  );
  const [occupiedPromptTable, setOccupiedPromptTable] =
    useState<ComputedTableLiveInfo | null>(null);

  // Drag & Drop en vivo sobre el plano del salón
  const floorRef = useRef<HTMLDivElement | null>(null);
  const [draggingNum, setDraggingNum] = useState<number | null>(null);
  const [dragCoords, setDragCoords] = useState<{ xPct: number; yPct: number } | null>(
    null
  );
  const dragMovedRef = useRef(false);

  // Estado para Reserva por Día y Hora directo en el Showroom
  const todayISO = useMemo(() => getLocalTodayISO(0), []);
  const tomorrowISO = useMemo(() => getLocalTodayISO(1), []);
  const dayAfterISO = useMemo(() => getLocalTodayISO(2), []);
  const [resDate, setResDate] = useState<string>(todayISO);
  const [resTime, setResTime] = useState<string>('20:00');
  const [resGuests, setResGuests] = useState<number>(4);
  const [selectedResTable, setSelectedResTable] = useState<number | null>(null);
  const [resName, setResName] = useState(savedProfile.name);
  const [resPhone, setResPhone] = useState(savedProfile.phone);
  const [resNote, setResNote] = useState('');
  const [confirmedRes, setConfirmedRes] = useState<TableReservation | null>(null);

  const counts = useMemo(() => {
    let free = 0;
    let occupied = 0;
    let reserved = 0;
    let disabled = 0;
    for (const item of liveTables) {
      if (item.liveState === 'libre') free++;
      else if (item.liveState === 'ocupada') occupied++;
      else if (item.liveState === 'reservada') reserved++;
      else disabled++;
    }
    return { free, occupied, reserved, disabled };
  }, [liveTables]);

  const selectedEditInfo = useMemo(
    () =>
      liveTables.find((t) => t.table.number === editingTableNum) ??
      liveTables[0] ??
      null,
    [editingTableNum, liveTables]
  );

  // Cálculo de disponibilidad por horario cuando está activo el modo "Reservar"
  const slotConflictByTable = useMemo(() => {
    const map = new Map<number, TableReservation | null>();
    for (const { table } of liveTables) {
      map.set(
        table.number,
        findConflictingReservation(table.number, resDate, resTime, reservations)
      );
    }
    return map;
  }, [liveTables, resDate, resTime, reservations]);

  const computePointerPct = (clientX: number, clientY: number) => {
    const rect = floorRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { xPct: 50, yPct: 50 };
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    // Snap suave de 1% para alineación arquitectónica limpia
    const xPct = Math.round(Math.min(89, Math.max(11, rawX)));
    const yPct = Math.round(Math.min(84, Math.max(24, rawY)));
    return { xPct, yPct };
  };

  const handleTablePointerDown = (
    e: PointerEvent<HTMLButtonElement>,
    info: ComputedTableLiveInfo
  ) => {
    if (mode !== 'edit') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMovedRef.current = false;
    setEditingTableNum(info.table.number);
    setDraggingNum(info.table.number);
    setDragCoords({ xPct: info.table.xPct, yPct: info.table.yPct });
  };

  const handleTablePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (mode !== 'edit' || draggingNum === null) return;
    e.stopPropagation();
    dragMovedRef.current = true;
    setDragCoords(computePointerPct(e.clientX, e.clientY));
  };

  const handleTablePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (mode !== 'edit' || draggingNum === null) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // noop
    }
    if (dragMovedRef.current && dragCoords) {
      moveTenantShowroomTable(
        tenant.slug,
        draggingNum,
        dragCoords.xPct,
        dragCoords.yPct
      );
      onTablesMutated();
      onNotify(`Mesa #${draggingNum} movida en el salón`);
    }
    setDraggingNum(null);
    setDragCoords(null);
  };

  const handleTableClick = (info: ComputedTableLiveInfo) => {
    const { table, liveState } = info;

    if (mode === 'edit') {
      setEditingTableNum(table.number);
      return;
    }

    if (mode === 'reserve') {
      if (!table.enabled) {
        onNotify(`La Mesa #${table.number} no está habilitada`);
        return;
      }
      const conflict = slotConflictByTable.get(table.number);
      if (conflict) {
        onNotify(
          `La Mesa #${table.number} ya está reservada a las ${conflict.timeSlot}. Elige otra mesa verde.`
        );
        return;
      }
      setSelectedResTable(table.number);
      setConfirmedRes(null);
      return;
    }

    // Modo Selección Normal -> Abrir el Menú al hacer clic en la mesa!
    if (!table.enabled) {
      onNotify(`La Mesa #${table.number} está cerrada temporalmente. Elige una mesa libre.`);
      return;
    }

    if (
      liveState === 'ocupada' &&
      !isStaffContext &&
      currentTableNumber !== table.number
    ) {
      setOccupiedPromptTable(info);
      return;
    }

    onSelectTableForMenu(table.number);
  };

  const handleAddTable = () => {
    const { created } = addTenantShowroomTable(tenant.slug, {
      capacity: 4,
      shape: 'square',
      zone: 'Salón Principal',
    });
    setEditingTableNum(created.number);
    onTablesMutated();
    onNotify(`¡Mesa #${created.number} añadida al salón! Arrástrala donde gustes.`);
  };

  const handleDeleteSelectedTable = () => {
    if (!selectedEditInfo) return;
    if (liveTables.length <= 1) {
      onNotify('El salón debe conservar al menos 1 mesa.');
      return;
    }
    const targetNum = selectedEditInfo.table.number;
    const remaining = removeTenantShowroomTable(tenant.slug, targetNum);
    setEditingTableNum(remaining[0]?.number ?? null);
    onTablesMutated();
    onNotify(`Mesa #${targetNum} quitada del salón`);
  };

  const handlePatchSelectedTable = (
    patch: Partial<
      Pick<
        RestaurantTable,
        'capacity' | 'shape' | 'rotation' | 'zone' | 'enabled' | 'manualState'
      >
    >
  ) => {
    if (!selectedEditInfo) return;
    updateTenantTableConfig(
      tenant.slug,
      selectedEditInfo.table.number,
      patch,
      tenant.tableCount
    );
    onTablesMutated();
  };

  const handleStaffToggleOccupancy = (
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
    const currentlyOccupied =
      Boolean(activeOrder) || Boolean(seatedRes) || table.manualState === 'ocupada';
    updateTenantTableConfig(
      tenant.slug,
      table.number,
      { manualState: currentlyOccupied ? 'auto' : 'ocupada' },
      tenant.tableCount
    );
    onTablesMutated();
    onNotify(
      currentlyOccupied
        ? `Mesa #${table.number} liberada en vivo`
        : `Mesa #${table.number} marcada ocupada`
    );
  };

  const handleConfirmReservation = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedResTable) {
      onNotify('Toca una mesa disponible en el plano para reservarla.');
      return;
    }
    const cleanName = sanitizeText(resName.trim(), 50);
    const cleanPhone = sanitizeText(resPhone.trim(), 20);
    if (!cleanName || !cleanPhone) {
      onNotify('Ingresa tu nombre y celular WhatsApp para confirmar la reserva.');
      return;
    }
    const conflict = findConflictingReservation(
      selectedResTable,
      resDate,
      resTime,
      reservations
    );
    if (conflict) {
      onNotify(`Esa mesa ya se reservó a las ${conflict.timeSlot}. Toca otra mesa.`);
      return;
    }

    saveCustomerProfile({
      ...savedProfile,
      name: cleanName,
      phone: cleanPhone,
    });

    const created = createTableReservation(tenant.slug, {
      tableNumber: selectedResTable,
      dateISO: resDate,
      timeSlot: resTime,
      guests: resGuests,
      customerName: cleanName,
      customerPhone: cleanPhone,
      note: sanitizeText(resNote.trim(), 95) || undefined,
    });

    setConfirmedRes(created);
    onReservationCreated?.(created);
    onTablesMutated();
    window.open(
      buildReservationWhatsAppUrl(created, tenant),
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <section
      className="showroom-experience-wrap"
      aria-label={`Salón Showroom en vivo de ${tenant.name}`}
    >
      {/* CABECERA DEL SHOWROOM */}
      <div className="showroom-top-panel">
        <div className="showroom-heading-block">
          <span className="showroom-kicker">
            <Sparkles size={13} /> SHOWROOM EN VIVO • {tenant.name.toUpperCase()}
          </span>
          <h1 className="showroom-main-title">
            {mode === 'edit'
              ? 'Diseña tu Salón: Arrastra, Añade o Quita Mesas'
              : mode === 'reserve'
              ? 'Elige Día, Hora y Toca la Mesa que Quieres Reservar'
              : isStaffContext
              ? 'Plano del Salón en Vivo — Toca una Mesa para Abrir Pedido POS'
              : 'Elige tu Mesa en el Salón para Abrir el Menú'}
          </h1>
          <p className="showroom-subcopy">
            {mode === 'edit'
              ? 'Mantén presionada cualquier mesa para moverla por el piso, cambiar cantidad de sillas, forma o añadir nuevas mesas.'
              : mode === 'reserve'
              ? 'Las mesas en verde están disponibles para la fecha y hora seleccionadas.'
              : 'Toca la mesa donde estás sentado (o cualquier mesa libre) para ver todos los platos y pedir directo a cocina sin hacer fila.'}
          </p>
        </div>

        {/* Botonera de Modos del Showroom */}
        <div className="showroom-mode-bar">
          <button
            type="button"
            className={`showroom-mode-btn ${mode === 'select' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('select');
              setOccupiedPromptTable(null);
            }}
          >
            <Utensils size={15} />
            <span>{isStaffContext ? 'Atender Mesas' : 'Elegir Mesa y Ver Menú'}</span>
          </button>

          <button
            type="button"
            className={`showroom-mode-btn ${mode === 'reserve' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('reserve');
              setOccupiedPromptTable(null);
            }}
          >
            <CalendarDays size={15} />
            <span>Reservar por Día y Hora</span>
          </button>

          {isStaffContext ? (
            <button
              type="button"
              className={`showroom-mode-btn is-architect ${
                mode === 'edit' ? 'is-active' : ''
              }`}
              onClick={() => {
                setMode(mode === 'edit' ? 'select' : 'edit');
                setOccupiedPromptTable(null);
              }}
            >
              {mode === 'edit' ? <Check size={15} /> : <Pencil size={15} />}
              <span>
                {mode === 'edit'
                  ? 'Guardar Salón'
                  : 'Editar Salón (Mover / +Mesas)'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className={`showroom-mode-btn is-architect-subtle ${
                mode === 'edit' ? 'is-active' : ''
              }`}
              title="Modo demostración: mover, añadir o quitar mesas del salón"
              onClick={() => {
                setMode(mode === 'edit' ? 'select' : 'edit');
                setOccupiedPromptTable(null);
              }}
            >
              {mode === 'edit' ? <Check size={14} /> : <Pencil size={14} />}
              <span>{mode === 'edit' ? 'Guardar Salón' : 'Personalizar Salón'}</span>
            </button>
          )}
        </div>
      </div>

      {/* BARRA DE HERRAMIENTAS DE EDICIÓN ARQUITECTÓNICA (AÑADIR, QUITAR, MOVER, SILLAS, FORMA) */}
      {mode === 'edit' && (
        <div className="showroom-architect-toolbar">
          <div className="architect-primary-actions">
            <button
              type="button"
              className="architect-add-table-btn"
              onClick={handleAddTable}
            >
              <Plus size={16} strokeWidth={2.6} />
              <span>Añadir Nueva Mesa</span>
            </button>

            <button
              type="button"
              className="architect-reset-btn"
              onClick={() => {
                resetTenantShowroomLayout(tenant.slug, 12);
                setEditingTableNum(1);
                onTablesMutated();
                onNotify('Plano original de 12 mesas restaurado');
              }}
            >
              <RotateCcw size={14} />
              <span>Restaurar Plano Base</span>
            </button>

            <span className="architect-drag-tip">
              <Move size={14} /> Arrastra cualquier mesa con el mouse o el dedo
            </span>
          </div>

          {selectedEditInfo && (
            <div className="architect-inspector-bar">
              <div className="inspector-title-pill">
                Editando: <strong>Mesa #{selectedEditInfo.table.number}</strong>
              </div>

              {/* Forma de la mesa */}
              <div className="inspector-group">
                <span>Forma:</span>
                {(
                  [
                    { id: 'round', label: 'Redonda' },
                    { id: 'square', label: 'Cuadrada' },
                    { id: 'rect', label: 'Rectangular' },
                  ] as const
                ).map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    className={`inspector-chip ${
                      selectedEditInfo.table.shape === sh.id ? 'is-selected' : ''
                    }`}
                    onClick={() => handlePatchSelectedTable({ shape: sh.id })}
                  >
                    {sh.label}
                  </button>
                ))}
              </div>

              {/* Cantidad de sillas */}
              <div className="inspector-group">
                <span>Sillas:</span>
                {[2, 4, 6, 8].map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    className={`inspector-chip ${
                      selectedEditInfo.table.capacity === cap ? 'is-selected' : ''
                    }`}
                    onClick={() =>
                      handlePatchSelectedTable({
                        capacity: cap,
                        shape:
                          cap >= 6
                            ? 'rect'
                            : selectedEditInfo.table.shape === 'rect' && cap <= 2
                            ? 'round'
                            : selectedEditInfo.table.shape,
                      })
                    }
                  >
                    {cap}p
                  </button>
                ))}
              </div>

              {/* Zona */}
              <div className="inspector-group">
                <select
                  aria-label="Zona de la mesa"
                  className="inspector-select"
                  value={selectedEditInfo.table.zone}
                  onChange={(e) =>
                    handlePatchSelectedTable({ zone: e.target.value as TableZone })
                  }
                >
                  <option value="Salón Principal">Salón Principal</option>
                  <option value="Ventana / Terraza">Ventana / Terraza</option>
                  <option value="Zona Familiar">Zona Familiar</option>
                </select>
              </div>

              {/* Girar 90 grados */}
              {selectedEditInfo.table.shape !== 'round' && (
                <button
                  type="button"
                  className="inspector-chip"
                  onClick={() =>
                    handlePatchSelectedTable({
                      rotation: selectedEditInfo.table.rotation === 90 ? 0 : 90,
                    })
                  }
                >
                  <RotateCw size={13} /> Girar 90°
                </button>
              )}

              {/* Habilitar / Deshabilitar */}
              <button
                type="button"
                className={`inspector-chip ${
                  selectedEditInfo.table.enabled ? '' : 'is-warn'
                }`}
                onClick={() => {
                  toggleTenantTableEnabled(
                    tenant.slug,
                    selectedEditInfo.table.number,
                    tenant.tableCount
                  );
                  onTablesMutated();
                }}
              >
                <Power size={13} />
                <span>
                  {selectedEditInfo.table.enabled ? 'Habilitada' : 'Deshabilitada'}
                </span>
              </button>

              {isStaffContext && selectedEditInfo.table.enabled && (
                <button
                  type="button"
                  className="inspector-chip"
                  onClick={() =>
                    handleStaffToggleOccupancy(
                      selectedEditInfo.table,
                      selectedEditInfo.activeOrder,
                      selectedEditInfo.activeSeatedReservation
                    )
                  }
                >
                  {selectedEditInfo.liveState === 'ocupada'
                    ? 'Liberar Mesa'
                    : 'Marcar Ocupada'}
                </button>
              )}

              {/* Quitar Mesa */}
              <button
                type="button"
                className="inspector-delete-btn"
                onClick={handleDeleteSelectedTable}
              >
                <Trash2 size={14} />
                <span>Quitar Mesa #{selectedEditInfo.table.number}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* SELECTOR DE FECHA Y HORA EN VIVO SOBRE EL SHOWROOM (MODO RESERVAR) */}
      {mode === 'reserve' && (
        <div className="showroom-reserve-bar">
          <div className="reserve-bar-controls">
            <div className="inspector-group">
              <span>Día:</span>
              {[
                { iso: todayISO, label: 'Hoy' },
                { iso: tomorrowISO, label: 'Mañana' },
                { iso: dayAfterISO, label: 'Pasado mañana' },
              ].map((d) => (
                <button
                  key={d.iso}
                  type="button"
                  className={`inspector-chip ${resDate === d.iso ? 'is-selected' : ''}`}
                  onClick={() => setResDate(d.iso)}
                >
                  {d.label}
                </button>
              ))}
              <input
                type="date"
                aria-label="Fecha de reserva"
                className="inspector-date-input"
                min={todayISO}
                value={resDate}
                onChange={(e) => setResDate(e.target.value || todayISO)}
              />
            </div>

            <div className="inspector-group">
              <span>
                <Clock size={13} /> Hora:
              </span>
              <select
                aria-label="Hora de reserva"
                className="inspector-select"
                value={resTime}
                onChange={(e) => setResTime(e.target.value)}
              >
                {RESERVATION_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot} hrs
                  </option>
                ))}
              </select>
            </div>

            <div className="inspector-group">
              <span>
                <Users size={13} /> Personas:
              </span>
              {[2, 4, 6, 8].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`inspector-chip ${resGuests === g ? 'is-selected' : ''}`}
                  onClick={() => setResGuests(g)}
                >
                  {g === 8 ? '8+' : `${g}p`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LEYENDA EN VIVO + ACCESO RÁPIDO A DELIVERY / PARA LLEVAR */}
      <div className="showroom-status-strip">
        <div className="live-floor-counters">
          <span className="floor-stat-pill is-free">
            <span className="floor-dot" /> {counts.free} Mesas Libres
          </span>
          <span className="floor-stat-pill is-reserved">
            <span className="floor-dot" /> {counts.reserved} Reservadas Hoy
          </span>
          <span className="floor-stat-pill is-occupied">
            <span className="floor-dot" /> {counts.occupied} Ocupadas
          </span>
          {counts.disabled > 0 && (
            <span className="floor-stat-pill is-disabled">
              {counts.disabled} Cerradas
            </span>
          )}
        </div>

        {!isStaffContext && onSkipToTakeoutOrDelivery && (
          <div className="showroom-offpremise-pills">
            <span>¿No estás en una mesa?</span>
            <button
              type="button"
              className="offpremise-btn"
              onClick={() => onSkipToTakeoutOrDelivery('llevar')}
            >
              <Store size={14} /> Para Llevar →
            </button>
            <button
              type="button"
              className="offpremise-btn is-delivery"
              onClick={() => onSkipToTakeoutOrDelivery('delivery')}
            >
              <Bike size={14} /> Delivery a Casa →
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================
          PLANO ARQUITECTÓNICO 2.5D DEL RESTAURANTE (SHOWROOM REALISTA)
         ======================================================================== */}
      <div className="showroom-scroll-viewport">
        <div
          ref={floorRef}
          className={`showroom-floor-stage ${mode === 'edit' ? 'is-edit-grid' : ''}`}
        >
          {/* ELEMENTO ARQUITECTÓNICO SUPERIOR: MOSTRADOR DE CAJA POS + PASAPPLATOS DE COCINA */}
          <div className="arch-kitchen-counter" aria-hidden="true">
            <div className="arch-counter-zone is-cashier-zone">
              <span className="arch-lamp-dot" />
              <div>
                <strong>CAJA POS & RECEPCIÓN</strong>
                <small>Cobros y atención</small>
              </div>
            </div>
            <div className="arch-counter-zone is-pass-zone">
              <span className="arch-lamp-dot" />
              <div>
                <strong>COCINA & DESPACHO CALIENTE</strong>
                <small>Pedidos QR entran directo sin fila</small>
              </div>
              <span className="arch-lamp-dot" />
            </div>
          </div>

          {/* MURO IZQUIERDO CON APLIQUE CÁLIDO */}
          <div className="arch-left-wall" aria-hidden="true">
            <span>SALÓN PRINCIPAL</span>
          </div>

          {/* GRAN VENTANAL PANORÁMICO DERECHO CON JARDINERAS */}
          <div className="arch-right-window" aria-hidden="true">
            <span className="arch-planter" />
            <span className="arch-window-caption">VENTANAL / TERRAZA</span>
            <span className="arch-planter" />
            <span className="arch-planter" />
          </div>

          {/* MARCAS DE AGUA DE ZONAS EN EL PISO DE MADERA */}
          <div className="arch-zone-watermark is-main" aria-hidden="true">
            SALÓN PRINCIPAL
          </div>
          <div className="arch-zone-watermark is-terrace" aria-hidden="true">
            ZONA VENTANAL
          </div>
          <div className="arch-zone-watermark is-family" aria-hidden="true">
            ZONA FAMILIAR
          </div>

          {/* RENDERIZADO 2.5D DE CADA MESA CON SUS SILLAS REALISTAS */}
          {liveTables.map((info) => {
            const {
              table,
              liveState,
              activeOrder,
              readyToServeOrders,
              pendingCalls,
              tableBillTotalBs,
              nextTodayReservation,
            } = info;
            const isDragging = draggingNum === table.number && dragCoords !== null;
            const x = isDragging ? dragCoords.xPct : table.xPct;
            const y = isDragging ? dragCoords.yPct : table.yPct;

            // Estado visual según el modo activo (En vivo ahora vs Horario de Reserva)
            const slotConflict = slotConflictByTable.get(table.number) ?? null;
            const visualState =
              mode === 'reserve'
                ? !table.enabled
                  ? 'deshabilitada'
                  : slotConflict
                  ? 'reservada'
                  : 'libre'
                : liveState;

            const isSelected =
              (mode === 'edit' && selectedEditInfo?.table.number === table.number) ||
              (mode === 'reserve' && selectedResTable === table.number) ||
              (mode === 'select' && currentTableNumber === table.number);

            const chairs = buildChairPositions(
              table.shape,
              table.capacity,
              table.rotation
            );

            return (
              <button
                key={table.number}
                type="button"
                className={`showroom-table-unit shape-${table.shape} rot-${
                  table.rotation
                } cap-${table.capacity} state-${visualState} ${
                  isSelected ? 'is-selected' : ''
                } ${isDragging ? 'is-dragging' : ''}`}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                }}
                onPointerDown={(e) => handleTablePointerDown(e, info)}
                onPointerMove={handleTablePointerMove}
                onPointerUp={handleTablePointerUp}
                onClick={() => {
                  if (!dragMovedRef.current) {
                    handleTableClick(info);
                  }
                  dragMovedRef.current = false;
                }}
                aria-label={`Mesa #${table.number}, ${table.capacity} personas, ${
                  visualState === 'libre'
                    ? 'Libre, clic para abrir menú'
                    : visualState === 'ocupada'
                    ? 'Ocupada'
                    : visualState === 'reservada'
                    ? 'Reservada'
                    : 'Deshabilitada'
                }`}
              >
                {/* Sillas individuales alrededor de la mesa */}
                {chairs.map((ch) => (
                  <span
                    key={ch.id}
                    className={`showroom-chair side-${ch.side}`}
                    style={ch.style}
                    aria-hidden="true"
                  />
                ))}

                {/* Tablero realista de madera con QR, alertas de mesero y platos si está ocupada */}
                <span className="showroom-tabletop">
                  {pendingCalls.length > 0 && mode !== 'reserve' && (
                    <span className="tabletop-call-beacon" aria-hidden="true">
                      🔔
                    </span>
                  )}
                  {readyToServeOrders.length > 0 &&
                    isStaffContext &&
                    mode !== 'reserve' && (
                      <span className="tabletop-ready-beacon" aria-hidden="true">
                        LISTO
                      </span>
                    )}

                  {visualState === 'ocupada' && mode !== 'reserve' && (
                    <span className="tabletop-plates" aria-hidden="true">
                      <i />
                      <i />
                    </span>
                  )}

                  <span className="tabletop-qr-stand" aria-hidden="true">
                    <QrCode size={10} />
                  </span>

                  <strong className="tabletop-number">Mesa {table.number}</strong>

                  <span className={`tabletop-status-tag state-${visualState}`}>
                    {mode === 'reserve'
                      ? selectedResTable === table.number
                        ? 'ELEGIDA ✓'
                        : !table.enabled
                        ? 'CERRADA'
                        : slotConflict
                        ? `RES. ${slotConflict.timeSlot}`
                        : `LIBRE • ${table.capacity}p`
                      : !table.enabled
                      ? 'CERRADA'
                      : liveState === 'ocupada'
                      ? isStaffContext && tableBillTotalBs > 0
                        ? formatBs(tableBillTotalBs)
                        : activeOrder
                        ? activeOrder.folio
                        : 'OCUPADA'
                      : liveState === 'reservada'
                      ? `RES ${nextTodayReservation?.timeSlot}`
                      : `LIBRE • ${table.capacity}p`}
                  </span>
                </span>

                {mode === 'select' && visualState === 'libre' && (
                  <span className="table-hover-cta">
                    {isStaffContext ? 'Abrir POS →' : 'Ver Menú →'}
                  </span>
                )}
              </button>
            );
          })}

          {/* ELEMENTO ARQUITECTÓNICO INFERIOR: PUERTA DOBLE DE ENTRADA + ALFOMBRA */}
          <div className="arch-entrance-gate" aria-hidden="true">
            <div className="arch-door-wing is-left" />
            <div className="arch-welcome-mat">
              <span>ENTRADA PRINCIPAL</span>
              <small>↑ TOCA TU MESA PARA VER EL MENÚ ↑</small>
            </div>
            <div className="arch-door-wing is-right" />
          </div>
        </div>
      </div>

      {/* AVISO SI UN CLIENTE TOCA UNA MESA QUE YA TIENE UN PEDIDO ACTIVO */}
      {occupiedPromptTable && mode === 'select' && (
        <div className="showroom-occupied-dialog">
          <div>
            <strong>
              La Mesa #{occupiedPromptTable.table.number} figura ocupada en este momento
              {occupiedPromptTable.activeOrder
                ? ` (Orden #${occupiedPromptTable.activeOrder.folio})`
                : ''}
              .
            </strong>
            <p>
              ¿Estás sentado en esta mesa y deseas pedir otra ronda o prefieres elegir una
              mesa libre en verde?
            </p>
          </div>
          <div className="showroom-occupied-actions">
            <button
              type="button"
              className="secondary-warm-btn"
              onClick={() => setOccupiedPromptTable(null)}
            >
              Elegir otra mesa libre
            </button>
            <button
              type="button"
              className="checkout-primary-btn is-inline"
              onClick={() => {
                const num = occupiedPromptTable.table.number;
                setOccupiedPromptTable(null);
                onSelectTableForMenu(num);
              }}
            >
              <ShoppingBag size={15} /> Sí, estoy en Mesa #{occupiedPromptTable.table.number} →
            </button>
          </div>
        </div>
      )}

      {/* PANEL DE CONFIRMACIÓN DE RESERVA CUANDO ELIGE MESA EN MODO RESERVA */}
      {mode === 'reserve' && (
        <div className="showroom-reserve-drawer">
          {confirmedRes ? (
            <div className="reservation-success-box">
              <div className="res-success-badge">
                <CheckCircle2 size={26} />
                <div>
                  <span className="eyebrow-tag">RESERVA GUARDADA EN EL SALÓN</span>
                  <h4>
                    #{confirmedRes.code} • Mesa #{confirmedRes.tableNumber} —{' '}
                    {formatDateHuman(confirmedRes.dateISO)} a las {confirmedRes.timeSlot}{' '}
                    hrs
                  </h4>
                </div>
              </div>
              <div className="showroom-occupied-actions">
                <a
                  href={buildReservationWhatsAppUrl(confirmedRes, tenant)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="checkout-primary-btn is-whatsapp is-inline"
                >
                  <MessageCircle size={16} /> Enviar Reserva por WhatsApp
                </a>
                <button
                  type="button"
                  className="secondary-warm-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      buildReservationWhatsAppMessage(confirmedRes, tenant)
                    );
                    onNotify('Comprobante de reserva copiado');
                  }}
                >
                  <Copy size={14} /> Copiar Ticket
                </button>
                <button
                  type="button"
                  className="secondary-warm-btn"
                  onClick={() => onSelectTableForMenu(confirmedRes.tableNumber)}
                >
                  Ver Menú de Platos <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            <form className="showroom-reserve-form" onSubmit={handleConfirmReservation}>
              <div className="reserve-selected-summary">
                <CalendarDays size={18} />
                <div>
                  <strong>
                    {selectedResTable
                      ? `Mesa #${selectedResTable} seleccionada`
                      : 'Toca una mesa verde en el salón arriba'}
                  </strong>
                  <small>
                    {formatDateHuman(resDate)} • {resTime} hrs • {resGuests} personas
                  </small>
                </div>
              </div>

              <div className="reserve-inputs-inline">
                <input
                  type="text"
                  className="form-text-input"
                  placeholder="Tu nombre completo *"
                  value={resName}
                  maxLength={50}
                  onChange={(e) => setResName(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  className="form-text-input"
                  placeholder="Celular WhatsApp *"
                  value={resPhone}
                  maxLength={15}
                  onChange={(e) => setResPhone(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="form-text-input"
                  placeholder="Nota (cumpleaños, ventana...)"
                  value={resNote}
                  maxLength={90}
                  onChange={(e) => setResNote(e.target.value)}
                />
                <button
                  type="submit"
                  className="checkout-primary-btn is-whatsapp is-inline"
                  disabled={!selectedResTable}
                >
                  <Check size={16} />
                  <span>
                    {selectedResTable
                      ? `Reservar Mesa #${selectedResTable}`
                      : 'Elige una mesa'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
