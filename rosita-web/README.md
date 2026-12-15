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

## Estado de la actualización GPS y rutas

La página incluye catálogo, carrito, checkout, botón **USAR MI UBICACIÓN ACTUAL (GPS)** y cotización de ruta en carretera mediante la Edge Function `web-delivery-order`.

La función conserva la validación del cliente, catálogo y precios, métodos Yape/Plin, estados iniciales pendientes y registro en `delivery_customers` / `delivery_orders`. La tarifa se recalcula en el servidor y se guarda en `delivery_orders.delivery_fee`; no se suma al subtotal de productos ni crea una venta (`sale_id` permanece NULL).

### Secretos requeridos en Supabase Edge Functions

- `GOOGLE_MAPS_API_KEY`: clave del servidor; nunca debe colocarse en variables `VITE_` ni en el navegador.
- `ROSITA_ORIGIN_ADDRESS`: origen de Rosita Crocants. Debe corresponder a la ficha exacta del negocio en Google Maps.
- `DELIVERY_RATE_PER_KM`: `1` (S/ 1.00 por km).
- `DELIVERY_MIN_FEE`: `5` (mínimo S/ 5.00).

La fórmula es `máximo(S/ 5.00, kilómetros de ruta × S/ 1.00)`, redondeada hacia arriba a céntimos. El costo se presenta como referencial y se guarda separado de los productos.

### Antes de producción

1. Verificar que `ROSITA_ORIGIN_ADDRESS` resuelva a la ubicación exacta del local Rosita Crocants en Santa Anita. Si Google Maps interpreta otra ubicación, no desplegar hasta corregir el origen.
2. Verificar que la clave tenga habilitada Routes API, restricciones apropiadas y límites de uso. La clave permanece como secreto de Supabase.
3. Confirmar que `delivery_orders.delivery_fee` existe y es numérico, y que `delivery_customers.reference` admite el texto de referencia y coordenadas GPS. No se incluye ninguna migración SQL ni cambio de RLS.
4. Probar primero en un proyecto/entorno de pruebas. No se han creado pedidos de prueba ni se ha desplegado esta función en producción.

Cuando el cliente usa GPS, sus coordenadas se guardan junto a la referencia existente del cliente; no se agregan columnas ni se modifica el esquema. El costo de carrera permanece en `delivery_fee`, separado del subtotal y sin crear ventas.

La función no modifica el POS, inventario, caja, pagos confirmados ni pedidos existentes. No despliegues el ZIP directamente sobre el sitio activo sin completar las verificaciones anteriores.


### Fotografías locales de Rosita
Las 10 fotografías originales están en `public/fotos-rosita/` y se sirven como archivos estáticos de Vite. No requieren Supabase Storage ni configuración de bucket.


Actualización de vista previa: el banner navideño reemplaza la imagen circular de pan en la portada. Se conserva el logo original del proyecto como archivo separado y se superpone sin redibujarlo en el banner. No se modificaron catálogo, precios, carrito, GPS ni la función de pedidos.


Actualización de portada (banner navideño a todo el ancho):
- El banner reemplaza por completo el contenido anterior de la portada donde aparecía el pan.
- Se extiende de borde a borde dentro del área hero, debajo de la navegación y encima de la franja de beneficios.
- La navegación superior y la franja de Delivery/Pago digital/Atención/Calidad se conservan.
- Se superpone el archivo original public/logo-rosita.webp sobre el emblema circular del banner, sin modificar el archivo del logo.
- No se modificaron catálogo, precios, carrito, GPS, lógica de pedidos ni funciones de Supabase.


CORRECCIÓN V2:
Se reemplazó el arte del banner por una composición horizontal nueva, recortada para ocupar únicamente el espacio hero. La navegación superior y la franja de beneficios pertenecen al sitio React y permanecen independientes. Se mantiene el logo original como archivo superpuesto. No se alteraron precios, catálogo, carrito, GPS, Supabase ni lógica de pedidos.


V3: se añadieron los botones funcionales 'Haz tu pedido online' y 'Contáctanos' superpuestos en la parte superior del banner. Se conservan sus destinos (#carta y #contacto). No se modificaron catálogo, precios, pagos, GPS, Supabase ni pedidos.


V4 - Correcciones solicitadas:
- Reemplazado el logo del encabezado y el logo del banner por el archivo de logo nítido enviado por el usuario, sin redibujarlo.
- Botones 'Haz tu pedido online' y 'Contáctanos' colocados en la franja superior del banner, por encima del texto de Promoción Navideña.
- La sección Contacto ahora muestra 983 082 870 y 913 261 960 como enlaces telefónicos.
- WhatsApp enlaza directamente al 983 082 870 (https://wa.me/51983082870).
No se modificaron catálogo, precios, carrito, GPS, Supabase ni la función de pedidos.


V5: botones ubicados en la esquina superior izquierda del banner, antes del título PROMOCIÓN NAVIDEÑA; logo del encabezado y bloque Nosotros con object-fit contain para evitar recorte/deformación; contactos 983 082 870 y 913 261 960 y WhatsApp wa.me/51983082870.


Actualización de imágenes de productos aprobada:
- Chicharrón > Por kilo: public/plato-kilo-chicharron.webp
- Caja china > Por kilo: public/plato-kilo-caja-china.webp
Solo se cambiaron las dos fotografías de esas tarjetas. Precios, opciones de peso, porciones, catálogo restante, carrito, GPS, Supabase y pedidos permanecen sin cambios.
