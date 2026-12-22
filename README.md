# KROKANTE Cloud — SaaS Multi-Tenant en 3 Estaciones para Pollerías (Menú QR + Caja POS + Cocina KDS)

Plataforma SaaS responsiva (celular, tablet, PC y Smart TV) en español con precios en Bolivianos (`Bs.`), diseñada alrededor de las **3 estaciones operativas reales** de una pollería moderna + panel administrativo por negocio.

## Las 4 Estaciones / Roles en Tiempo Real (+ Admin `/panel`)

1. **Rol 1 — Clientes: Showroom 2.5D + Menú QR (`/`)**:
   - Ejemplos: `/?negocio=krokante` o `/?negocio=polleria-don-pepe` (abre primero el **Showroom 2.5D del Salón**; al tocar una mesa abre el menú de esa mesa).
   - **Atención en Mesa QR sin Filas**: botones en vivo para **Llamar Mesero**, **Pedir Llajua / Servilletas** y **Pedir la Cuenta**, con envío directo a Cocina sin ventanas emergentes innecesarias.
   - **Pedidos Online desde Casa (`Para llevar` / `Delivery`)**: envío directo a Cocina (`/cocina`), registro de pago en Caja (`/caja`) y apertura de WhatsApp (`+591 76264631`) para comprobante QR.

2. **Rol 2 — Estación de Mesero y Salón (`/mesero`)**:
   - Protegido con usuario y contraseña del negocio.
   - **Showroom 2.5D en vivo** con balizas pulsantes de llamados de mesa (`🔔`) y bandejas listas en cocina (`LISTO`), comandero táctil rápido para abrir cuentas o **agregar rondas** a una mesa, y cobro en mesa (Efectivo / QR Simple / POS) liberando la mesa en 1 clic.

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
