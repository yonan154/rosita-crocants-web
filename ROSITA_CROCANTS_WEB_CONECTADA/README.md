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


## Función web-delivery-order (preparada, no desplegada)

La Edge Function valida datos del cliente, pagos Yape/Plin, productos, cantidades y precios; recalcula el subtotal en el servidor y registra cliente/pedido en las tablas existentes. `created_by` y `sale_id` quedan NULL: no crea ventas ni comandas.

Antes de producción:
- Configurar `SUPABASE_SERVICE_ROLE_KEY` como secreto de Edge Functions. Nunca en Cloudflare ni en el navegador.
- Revisar RLS/permisos y desplegar primero en entorno de pruebas.
- Confirmar tarifa de delivery: por ahora `delivery_fee` se guarda en 0.
- El formulario tiene observaciones, pero `delivery_orders` no tiene columna para guardarlas.
- La función valida contra una copia del catálogo de esta web; aún no consulta en vivo los precios del POS.
- Añadir controles anti-abuso e idempotencia antes de aceptar pedidos públicos.


## Cotización automática de delivery por ruta (preparada)

El checkout incluye un botón para cotizar la distancia por carretera y mostrar el costo de carrera separado del subtotal. La Edge Function `web-delivery-order` consulta Google Routes API desde el servidor y vuelve a calcular la tarifa al registrar el pedido; el navegador no puede enviar ni alterar el costo definitivo.

Antes de habilitarlo, configura estos secretos en Supabase Edge Functions:

- `GOOGLE_MAPS_API_KEY`: clave de Google Maps Platform con Routes API habilitada y restricciones apropiadas.
- `ROSITA_ORIGIN_ADDRESS`: dirección exacta confirmada del local de Rosita Crocants (no usar una referencia de puesto/pasaje hasta verificarla).
- `DELIVERY_RATE_PER_KM`: tarifa en soles por kilómetro, todavía pendiente de definir por el administrador.
- `DELIVERY_MIN_FEE`: tarifa mínima en soles, todavía pendiente de definir por el administrador.

La cotización no funcionará hasta que esos cuatro secretos estén configurados y la función esté desplegada. No se ha activado ningún servicio de Google ni se ha configurado una tarifa inventada. Google Maps Platform puede generar cargos según su plan y uso; revisar facturación y límites antes de habilitarla.

La fórmula preparada es `máximo(tarifa mínima, kilómetros de ruta × tarifa por kilómetro)`. El costo se guarda en `delivery_orders.delivery_fee`, se devuelve al checkout y permanece separado de la venta de productos.
