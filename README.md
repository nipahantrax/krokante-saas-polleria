# KROKANTE Cloud — SaaS Multi-Tenant en 3 Estaciones para Pollerías (Menú QR + Caja POS + Cocina KDS)

Plataforma SaaS responsiva (celular, tablet, PC y Smart TV) en español con precios en Bolivianos (`Bs.`), diseñada alrededor de las **3 estaciones operativas reales** de una pollería moderna + panel administrativo por negocio.

## Las 3 Secciones / Estaciones en Tiempo Real

1. **Sección 1 — Menú Público de Clientes (`/`)**:
   - Ejemplos: `/?negocio=krokante&mesa=1` o `/?negocio=polleria-don-pepe&mesa=1`
   - **Atención en Mesa QR sin Filas**: cuando el cliente llega al local, se sienta en una mesa libre y escanea el QR de su mesa (ej. `Mesa #1`), el menú abre directamente vinculado a esa mesa para que pida desde su asiento sin hacer fila en caja (marcando la mesa como ocupada en vivo).
   - **Mapa de Mesas Habilitadas en Vivo y Reservas por Día/Hora**: plano interactivo del salón por negocio donde el cliente ve qué mesas están libres/ocupadas/reservadas en tiempo real, o reserva una mesa eligiendo fecha, hora y cantidad de personas.
   - **En PC/Laptop (`>= 1100px`)**: layout de 2 columnas con barra lateral fija **"Tu Pedido en Vivo"** y sugerencias de bebidas/postres en 1 clic (sin barra inferior duplicada).
   - **En Celular/Tablet**: categorías fijas al hacer scroll, control `− N +` directo en cada tarjeta, checkout express en Mesa QR y memoria automática de datos del cliente.
   - **Flujo de Pedido Online desde Casa**: cuando un cliente confirma un pedido en línea, la comanda **entra directo a Cocina (`/cocina`)**, registra simultáneamente el **cobro pendiente en Caja (`/caja`)** y abre **WhatsApp (`+591 76264631`)** para que el cliente envíe su comprobante QR.

2. **Sección 2 — Terminal Táctil POS de Caja (`/caja`)**:
   - Protegido con usuario y contraseña del negocio.
   - **Toma Rápida en Mostrador**: cuadrícula visual de fotos grandes donde el cajero toca las imágenes de los platos (*"1 pollo y 1 hamburguesa"*) para sumarlos en 1 clic, elige *Mostrador / Para llevar* o *Salón Mesa #*, ingresa nombre/NIT, calcula automáticamente el **cambio en efectivo en `Bs.`** (con billetes rápidos `Exacto`, `Bs. 50`, `Bs. 100`, `Bs. 200`), o muestra el QR Simple, y pulsa **`ACEPTAR, COBRAR Y ENVIAR A COCINA`**.
   - **Bandeja de Pagos Online / WhatsApp**: recibe los registros de pago de pedidos online para revisar el comprobante enviado por WhatsApp y confirmar con 1 clic **`Confirmar Pago Verificado`**, actualizando en vivo el sello en Cocina y en la pantalla del cliente.

3. **Sección 3 — Monitor Exclusivo de Cocina KDS (`/cocina`)**:
   - Protegido con usuario y contraseña del negocio.
   - **Comandas estilo Ticket Térmico Profesional**: riel de 3 pasos (`PASO 1 Nuevas en Cola` → `PASO 2 En Cocina / Fuego` → `PASO 3 Listas p/ Despacho`), sello de origen y pago (`CAJA POS • PAGO VERIFICADO ✓` vs `PEDIDO ONLINE • PAGO PENDIENTE CAJA / VERIFICADO ✓`), marcado individual por plato (`✓`), cronómetro SLA e impresión térmica de 80mm.
   - **Resumen Agrupado en Fuego / Freidora**: barra superior que suma todas las unidades activas por plato y sabor (*Dorado vs Picante*).
   - **Modo TV Pantalla Completa**: modo oscuro de alto contraste para monitores o Smart TVs colgados en cocina.

4. **Administración, Menú y QR por Negocio (`/panel`)**:
   - Cuentas demo listas para probar:
     - **KROKANTE**: usuario `krokante` / clave `krokante2026`
     - **DON PEPE**: usuario `donpepe` / clave `pepe2026`
   - Editor de precios en `Bs.`, stock en vivo (*Disponible / Agotado*), credenciales, promos, arqueo CSV y generador de carteles QR PNG por mesa.
   - Esquema SQL Multi-Tenant listo para Supabase en [`supabase/schema.sql`](supabase/schema.sql).

## Desarrollo y Compilación

```bash
npm install
npm run dev
npm run build
```
