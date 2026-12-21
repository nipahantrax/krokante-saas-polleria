# Learn Taste Rules — Proyecto KFC Mobile Web App

Reglas acumuladas mediante el flujo **Agente Maestro (`ask-emil` → `diseno-app` / `diseno-web` / `apple-design` → `animate` / `choreograph` / `gestures` / `mobile-native` → `performance` / `seo` / `ciberseguridad` → `qA` / `break-ui` → `learn-taste`)**.

---

## Regla 1: Compensar márgenes blancos de fotografía de estudio en grids de 3 columnas
```
Rule: Escalar miniaturas de producto con margen blanco de estudio en tarjetas y avatares circulares
Why: Las fotografías comerciales cuadradas sobre fondo #FFFFFF incluyen ~15-18% de margen perimetral; sin compensación de escala, el alimento luce pequeño frente al contenedor.
Context: Al renderizar los 3 combos populares (8 Pcs Chicken Bucket, Zinger Burger Combo, 5 Pcs Hot & Crispy) y los 7 círculos de categorías.
Avoid: Renderizar fotos cuadradas de estudio a scale(1) con padding extra dentro de avatares de 48px o cards compactas.
Example: Usar `padding: 0; transform: scale(1.22)` en cards de producto y `object-fit: cover; transform: scale(1.26)` (o foco encuadrado `object-position: 30% 48%; scale(1.52)` para buckets) en avatares circulares.
```

## Regla 2: Preservar respiración tipográfica en titulares condensados sobre hero fotográfico
```
Rule: Mantener separación limpia entre el titular display izquierdo y el sujeto principal derecho del hero
Why: Una palabra larga en mayúsculas condensadas (`IRRESISTIBLE.`) a 27px puede rozar el borde del producto principal y reducir legibilidad figura-fondo.
Context: Hero promocional carmesí de KFC (`CRISPY. JUICY. IRRESISTIBLE.`).
Avoid: Dejar `max-width > 50%` con `font-size >= 27px` cuando el producto ocupa la mitad derecha desde el 50%.
Example: Ajustar `font-size: 24.5px`, `max-width: 48%` y desplazar sutilmente el encuadre derecho (`transform: translateX(12px) scale(1.02)`).
```

## Regla 3: Calibrar títulos de tarjetas de 3 columnas para cero truncamiento en datos reales y clamp seguro en casos extremos
```
Rule: Garantizar que los nombres reales del menú entren en 1 línea sin elipsis, manteniendo line-clamp para textos extremos (Break-UI)
Why: Truncar nombres clave como `8 Pcs Chicken Bucket` o `Zinger Burger Combo` resta claridad comercial, mientras que omitir `line-clamp` rompe la grilla ante nombres largos.
Context: Grilla `.combos-grid` de 3 columnas dentro de contenedor móvil de 428px.
Avoid: `font-size >= 10.8px` con padding horizontal alto en columnas de ~120px.
Example: Usar `font-size: 10.2px; letter-spacing: -0.02em; padding: 7px` junto con `-webkit-line-clamp: 1` verificado con el modo `Break-UI`.
```

## Regla 4: Optimizar peso en bytes de assets fotográficos generados y carga eager above-the-fold
```
Rule: Redimensionar JPEGs de alta resolución al doble exacto (2x Retina) de su tamaño de presentación y usar `loading="eager"` en elementos visibles en la pantalla inicial
Why: Servir imágenes de 400-580 KB con `loading="lazy"` dentro del viewport inicial provoca destellos blancos durante la decodificación y retrasa LCP.
Context: Optimización de las 10 fotografías de combos, categorías, hero y banner de oferta del 30% OFF.
Avoid: Dejar `loading="lazy"` en banners visibles sin scroll o imágenes crudas de >350 KB para miniaturas de 48-200px.
Example: Reducir hero a ~50 KB (900px), combos a ~39 KB (480px) y categorías a ~8 KB (240px), reduciendo el payload total de 4.6 MB a 241 KB.
```

## Regla 5: Nunca usar `ease-in` ni `transition: all` en interacciones de UI
```
Rule: Aplicar curvas `ease-out` fuertes estilo Apple y propiedades explícitas de compositor (`transform`, `opacity`)
Why: `ease-in` retrasa la respuesta inicial al toque del usuario y `transition: all` anima propiedades de layout no deseadas.
Context: Botones `+`, favoritos, cambio de categorías, toasts y drawers/sheets.
Avoid: `transition: all 0.3s ease-in` o `transform: scale(0)`.
Example: `transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1)` para botones y `cubic-bezier(0.32, 0.72, 0, 1)` (260ms) para sheets, respetando `@media (prefers-reduced-motion: reduce)` y `@media (hover: hover) and (pointer: fine)`.
```

## Regla 6: Sincronizar estados compuestos de filtros (`All` vs `View All` / `Show Top 3`)
```
Rule: Al volver a la categoría `All` o alternar `Show Top 3`, restablecer explícitamente los flags secundarios de expansión
Why: Si seleccionar una categoría específica activa `showAllCombos = true`, regresar a `All` sin restablecer `showAllCombos = false` impide volver a la vista curada de 3 combos destacados.
Context: Interacción cruzada entre `.categories-strip` y el botón `View All / Show Top 3`.
Avoid: Mutar `showAllCombos` en una sola dirección al cambiar de categoría.
Example: Al pulsar `All`, ejecutar `setShowAllCombos(false)` y asegurar coherencia con `activeTab`.
```

---

## Regla 7: Arquitectura Multi-Tenant desacoplada por `slug` y variables CSS dinámicas
```
Rule: Nunca hardcodear nombre, color, WhatsApp ni catálogo dentro de los componentes React
Why: Un SaaS vendible a múltiples pollerías necesita clonar identidad, precios en Bs., QR de cobro y comandas por negocio usando solo un `slug` (?negocio=polleria-don-pepe o /polleria-don-pepe).
Context: src/utils/tenantStore.ts, supabase/schema.sql y variables CSS dinámicas (`--brand-red`, `--brand-red-deep`, `--brand-soft`).
Avoid: Usar colores rojos fijos o rutas globales sin partición por `tenantSlug`.
Example: Inyectar `tenantThemeStyle` en `.app-shell` y aislar storage/BroadcastChannel con claves `krokante_saas_*_${slug}`.
```

## Regla 8: Localización real de pollería (Bs., porciones, tiempo, presa/guarnición/salsas y Pago QR)
```
Rule: Mostrar porciones y tiempo estimado en lugar de calorías/reseñas falsas, y permitir elegir presa, guarnición, extras y Pago QR Simple con comprobante
Why: En el flujo real de una pollería en Bolivia importan si un combo alcanza para 4-5 pers., en cuántos minutos sale, qué presa quiere el cliente (pecho/pierna/ala) y el respaldo del comprobante QR en Cocina.
Context: Tarjetas de producto, DishCustomizerModal y modal Tu Pedido.
Avoid: Mostrar `$`, `kcal`, reseñas inventadas o confirmar pedidos sin modalidad (Mesa/Llevar/Delivery) ni destino WhatsApp.
Example: Autocompletar `Mesa #N` desde `?mesa=4`, mostrar QR de cobro + botón `Guardar QR` + subida opcional de comprobante antes de enviar a WhatsApp (`+591 76264631`) y al KDS en 3 columnas.
```


## Regla 9: Separación operativa en 3 estaciones sincronizadas (`/`, `/caja`, `/cocina`)
```
Rule: Separar las interfaces por rol operativo real (Comensal, Cajero POS y Cocinero KDS) sincronizadas en vivo
Why: Mezclar controles administrativos con el menú público confunde al cliente, mientras que un cajero en mostrador necesita tocar fotos grandes y calcular cambio en Bs. en segundos, y cocina necesita ver comandas térmicas claras y totales agrupados de freidora en TV.
Context: CustomerApp (/), CashierPosView (/caja) y Monitor KDS (/cocina) en BusinessApp.
Avoid: Obligar al cajero a usar el formulario largo de delivery o bloquear la preparación en cocina cuando entra un pedido online.
Example: En mostrador (/caja) tocar fotos suma +1 con estado `CAJA POS • PAGO VERIFICADO ✓` directo a /cocina; en pedidos online (/) la orden entra directo a /cocina y crea un registro `pendiente` en la bandeja de pagos de /caja para validar el comprobante de WhatsApp en 1 clic.
```
