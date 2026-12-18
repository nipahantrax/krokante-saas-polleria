# KROKANTE Cloud — Menú Digital QR & SaaS Multi-Tenant para Pollerías

Aplicación web responsiva (celular, tablet, PC y Smart TV) para gestión de menú digital QR en Bolivianos (`Bs.`), personalización de platos, cobro con **QR Simple**, envío estructurado por **WhatsApp (`+591 76264631`)** y **Cuenta Maestra / Monitor de Comandas KDS en vivo**.

## Características principales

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
