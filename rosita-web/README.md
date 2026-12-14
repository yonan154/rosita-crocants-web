# ROSITA CROCANTS — tienda web

Proyecto React + Vite preparado para desplegarse en **Cloudflare Pages**.

## Publicación recomendada en Cloudflare Pages (con Git)

1. Descomprime este ZIP.
2. Sube la carpeta `rosita-web` a un repositorio GitHub.
3. En Cloudflare Dashboard entra a **Workers & Pages → Create → Pages → Connect to Git**.
4. Selecciona el repositorio.
5. Configura:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `/` si `package.json` está en la raíz del repositorio. Si subes el directorio padre, usa `/rosita-web`.
6. Guarda y despliega. Cloudflare asignará una dirección `*.pages.dev` disponible.

## Vista previa local

Requiere Node.js LTS.

```bash
npm install
cp .env.example .env
npm run dev
```

Para compilar:

```bash
npm run build
```

La carpeta que se publica es `dist`.

## Variables de entorno

El archivo `.env.example` muestra los nombres de variables necesarios para Supabase:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

En Cloudflare Pages configúralas en **Settings → Environment variables** y vuelve a desplegar. Usa solo la clave pública/anon; nunca pongas `service_role` en el navegador.

## Estado actual — importante

La página incluye diseño responsive, logo, catálogo de muestra basado en la versión de ROSITA SISTEMA recuperada, búsqueda y carrito. Los precios y presentaciones deben confirmarse antes de abrir ventas.

El formulario de pedido invoca una Supabase Edge Function llamada `web-delivery-order`, pero esa función segura todavía **no está implementada** en este paquete. Por eso no se deben aceptar pedidos reales ni anunciar que el envío a `delivery_orders` está operativo todavía. Antes de producción hay que verificar el esquema y RLS de `delivery_customers` y `delivery_orders`, definir cómo se asigna `created_by`, validar precios y delivery en servidor, y desplegar la función Edge. No se debe insertar desde el navegador usando una clave privilegiada.

También faltan por confirmar dirección/cobertura, tarifa de delivery, WhatsApp y redes oficiales. No se inventaron esos datos.
