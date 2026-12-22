import { useState } from 'react';
import { Check, Clock, Flame, Minus, Plus, Users, X } from 'lucide-react';
import {
  CHICKEN_CUTS,
  EXTRA_OPTIONS,
  formatBs,
  PREPARATION_STYLES,
  ProductItem,
  SAUCE_CHOICES,
  SIDE_CHOICES,
} from '../data/menuData';
import { OrderItemCustomization, sanitizeText } from '../utils/tenantStore';

interface DishCustomizerModalProps {
  product: ProductItem;
  initialQty?: number;
  initialCustomization?: OrderItemCustomization;
  isEditing?: boolean;
  onClose: () => void;
  onConfirm: (
    product: ProductItem,
    qty: number,
    customization: OrderItemCustomization,
    extrasTotalBs: number
  ) => void;
}

export function DishCustomizerModal({
  product,
  initialQty = 1,
  initialCustomization,
  isEditing = false,
  onClose,
  onConfirm,
}: DishCustomizerModalProps) {
  const supportsChickenCuts =
    product.allowCustomization !== false &&
    (product.hasChickenCuts ?? product.category === 'buckets');
  const [qty, setQty] = useState(initialQty);
  const [cut, setCut] = useState<string>(
    initialCustomization?.cut || (supportsChickenCuts ? CHICKEN_CUTS[0] : '')
  );
  const [preparation, setPreparation] = useState<string>(
    initialCustomization?.preparation ||
      (product.spicy ? 'Picante Crocante' : 'Original Dorado')
  );
  const [side, setSide] = useState<string>(initialCustomization?.side || SIDE_CHOICES[0]);
  const [sauces, setSauces] = useState<string[]>(
    initialCustomization?.sauces ?? ['Llajua Casera', 'Mayonesa']
  );
  const [extraIds, setExtraIds] = useState<string[]>(initialCustomization?.extraIds ?? []);
  const [note, setNote] = useState(initialCustomization?.note ?? '');

  const toggleSauce = (sauce: string) => {
    setSauces((prev) =>
      prev.includes(sauce) ? prev.filter((s) => s !== sauce) : [...prev, sauce]
    );
  };

  const toggleExtra = (id: string) => {
    setExtraIds((prev) =>
      prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]
    );
  };

  const extrasUnitBs = extraIds.reduce((sum, id) => {
    const found = EXTRA_OPTIONS.find((e) => e.id === id);
    return sum + (found?.priceBs ?? 0);
  }, 0);

  const lineTotalBs = (product.priceBs + extrasUnitBs) * qty;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label={`${isEditing ? 'Editar' : 'Personalizar'} ${product.title}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grab-bar" />
        <div className="sheet-header">
          <div>
            <span className="eyebrow-tag">
              {isEditing ? 'EDITAR EN TU PEDIDO' : 'PERSONALIZA TU PEDIDO'}
            </span>
            <h3 className="sheet-title">{product.title}</h3>
          </div>
          <button
            type="button"
            className="sheet-close-btn"
            aria-label="Cerrar detalle del plato"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="customizer-hero-row">
          <img
            src={product.image}
            alt={product.title}
            className="customizer-dish-img"
            width={160}
            height={140}
          />
          <div className="customizer-dish-meta">
            <p className="customizer-desc">{product.subtitle}</p>
            <div className="customizer-pills-row">
              <span className="meta-mini-pill">
                <Users size={12} /> {product.portions}
              </span>
              <span className="meta-mini-pill">
                <Clock size={12} /> {product.prepTime}
              </span>
              {product.spicy && (
                <span className="meta-mini-pill is-spicy">
                  <Flame size={12} /> Picante
                </span>
              )}
            </div>
            <p className="customizer-base-price">{formatBs(product.priceBs)}</p>
          </div>
        </div>

        {product.allowCustomization !== false && (
          <>
            {/* 1. Presa / Corte (solo en combos de piezas de pollo) */}
            {supportsChickenCuts && (
              <div className="customizer-group">
                <h4 className="customizer-group-title">1. Elige la Presa</h4>
                <div className="choice-chips-wrap">
                  {CHICKEN_CUTS.map((itemCut) => (
                    <button
                      key={itemCut}
                      type="button"
                      className={`choice-chip ${cut === itemCut ? 'is-selected' : ''}`}
                      onClick={() => setCut(itemCut)}
                    >
                      {cut === itemCut && <Check size={13} />}
                      <span>{itemCut}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Sabor / Preparación */}
            <div className="customizer-group">
              <h4 className="customizer-group-title">2. Sabor / Preparación</h4>
              <div className="choice-chips-wrap">
                {PREPARATION_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={`choice-chip ${preparation === style ? 'is-selected' : ''}`}
                    onClick={() => setPreparation(style)}
                  >
                    {preparation === style && <Check size={13} />}
                    <span>{style}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Guarnición */}
            <div className="customizer-group">
              <h4 className="customizer-group-title">3. Guarnición Incluida</h4>
              <div className="choice-chips-wrap">
                {SIDE_CHOICES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`choice-chip ${side === s ? 'is-selected' : ''}`}
                    onClick={() => setSide(s)}
                  >
                    {side === s && <Check size={13} />}
                    <span>{s}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Salsas incluidas */}
            <div className="customizer-group">
              <h4 className="customizer-group-title">
                4. Salsas de la Casa (Sin costo extra)
              </h4>
              <div className="choice-chips-wrap">
                {SAUCE_CHOICES.map((sauce) => {
                  const active = sauces.includes(sauce);
                  return (
                    <button
                      key={sauce}
                      type="button"
                      className={`choice-chip ${active ? 'is-selected' : ''}`}
                      onClick={() => toggleSauce(sauce)}
                    >
                      {active && <Check size={13} />}
                      <span>{sauce}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Extras en Bs. */}
            <div className="customizer-group">
              <h4 className="customizer-group-title">
                5. Extras (Llajua, Mayonesa, Gaseosa y más)
              </h4>
              <div className="extras-list">
                {EXTRA_OPTIONS.map((extra) => {
                  const checked = extraIds.includes(extra.id);
                  return (
                    <button
                      key={extra.id}
                      type="button"
                      className={`extra-row-btn ${checked ? 'is-selected' : ''}`}
                      onClick={() => toggleExtra(extra.id)}
                    >
                      <span>{extra.label}</span>
                      <span className="extra-price-tag">+{formatBs(extra.priceBs)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Nota para cocina */}
        <div className="customizer-group">
          <label className="customizer-group-title" htmlFor="dish-kitchen-note">
            Nota para Cocina (opcional)
          </label>
          <input
            id="dish-kitchen-note"
            type="text"
            className="form-text-input"
            placeholder="Ej. Salsas aparte, bien dorado, sin ensalada..."
            value={note}
            maxLength={90}
            onChange={(e) => setNote(sanitizeText(e.target.value, 90))}
          />
        </div>

        {/* Sticky Footer Cantidad + Confirmar */}
        <div className="customizer-footer is-sticky-footer">
          <div className="qty-stepper-lg">
            <button
              type="button"
              className="qty-btn"
              aria-label="Disminuir cantidad"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              <Minus size={15} />
            </button>
            <span className="qty-number">{qty}</span>
            <button
              type="button"
              className="qty-btn is-plus"
              aria-label="Aumentar cantidad"
              onClick={() => setQty((q) => Math.min(20, q + 1))}
            >
              <Plus size={15} />
            </button>
          </div>

          <button
            type="button"
            className="checkout-primary-btn is-inline"
            onClick={() => {
              onConfirm(
                product,
                qty,
                {
                  cut: supportsChickenCuts ? cut : '',
                  preparation:
                    product.allowCustomization !== false ? preparation : '',
                  side: product.allowCustomization !== false ? side : '',
                  sauces: product.allowCustomization !== false ? sauces : [],
                  extraIds: product.allowCustomization !== false ? extraIds : [],
                  note: note.trim(),
                },
                extrasUnitBs
              );
            }}
          >
            {isEditing ? 'Guardar Cambios' : 'Agregar'} • {formatBs(lineTotalBs)}
          </button>
        </div>
      </div>
    </div>
  );
}
