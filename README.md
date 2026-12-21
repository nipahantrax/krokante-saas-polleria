# KROKANTE Cloud — Menú Digital QR & SaaS Multi-Tenant para Pollerías

Aplicación web responsiva (celular, tablet, PC y Smart TV) para gestión de menú digital QR en Bolivianos (`Bs.`), personalización de platos, cobro con **QR Simple**, envío estructurado por **WhatsApp (`+591 76264631`)** y **Cuenta Maestra / Monitor de Comandas KDS en vivo**.

## Rutas separadas (Clientes vs Negocios)

1. **Menú Digital para Clientes (`/`)**:
   - Ejemplos: `/?negocio=krokante&mesa=4` o `/?negocio=polleria-don-pepe&mesa=2`
   - Interfaz 100 % enfocada en el comensal (sin botones de cocina ni selectores administrativos).
2. **Portal Privado para Negocios y Cocina (`/panel`)**:
   - Cada pollería ingresa con su propio **usuario y contraseña** (o registra un nuevo local con sus propias credenciales):
     - Demo 1 (`KROKANTE`): usuario `krokante` / clave `krokante2026`
     - Demo 2 (`DON PEPE`): usuario `donpepe` / clave `pepe2026`
   - Incluye **Tablero de Comandas Profesionales de Cocina** (estilo ticket térmico con riel, corte dentado, SLA en vivo y check individual por plato), **Menú/Precios/Credenciales** y **Generador de QR por Mesa**.

- **Multi-Tenant por URL**: cambia entre negocios con `/?negocio=krokante`, `/?negocio=polleria-don-pepe` o `/{slug}`, con paleta de color primaria dinámica en variables CSS.
- **Autocompletado de mesa QR**: escanea `/?negocio=krokante&mesa=4` y la modalidad **En mesa #4** se completa automáticamente.
- **Personalizador de platos**: elige **presa** (*Pecho, Pierna, Entrepierna, Ala, Mixto*), **sabor**, **guarnición**, **salsas incluidas** y **extras en Bs.** (*Llajua, Mayonesa, Gaseosa, Queso Cheddar, Papas, Presa*).
- **Flujo de pago y WhatsApp**: modalidad (*En mesa / Para llevar / Delivery con pin GPS*), **Pago QR Simple** con botón para guardar el QR y subir comprobante opcional, doble confirmación que registra el pedido en la **Cuenta Maestra** y abre WhatsApp con el ticket estructurado.
- **Cuenta Maestra (PIN demo `1234`)**:
  1. **Monitor de Comandas (KDS)**: tablero Kanban en 3 columnas (`Nuevo` → `En cocina` → `Listo`) con alerta sonora y vista del comprobante QR.
  2. **Editor de Menú y Promos**: precios en `Bs.`, disponibilidad (*Disponible / Agotado*), visibilidad, subida de fotos, logo, QR de cobro, estado *Abierto / Cerrado* y banner de descuento editable.
  3. **Generador de QR**: carteles PNG listos para imprimir por mesa (`Mesa #1`–`#12`) y enlace general para TikTok/WhatsApp Bio.
- **Base de datos lista para Supabase**: esquema SQL completo en [`supabase/schema.sql`](supabase/schema.sql).

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilación para producción

```bash
npm run build
```
