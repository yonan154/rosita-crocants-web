# ROSITA CROCANTS — tienda web

Sitio React + Vite con diseño responsive, logo original, carta basada en el catálogo encontrado en ROSITA SISTEMA, búsqueda, carrito y formulario de delivery.

## Ejecutar

1. Instalar Node.js LTS.
2. En esta carpeta ejecutar `npm install`.
3. Copiar `.env.example` a `.env` y completar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. Ejecutar `npm run dev` para vista previa local.
5. Ejecutar `npm run build` para generar `dist/`.

## Publicar gratis en Netlify

Subir el proyecto a un repositorio Git y conectarlo desde Netlify. Netlify usa `npm run build` y carpeta `dist` (configurado en `netlify.toml`). Definir las dos variables VITE_SUPABASE_* en Site configuration > Environment variables y volver a desplegar.

## Estado de la integración de pedidos

El catálogo y el carrito funcionan en el navegador. El formulario llama a una Supabase Edge Function llamada `web-delivery-order`.

**No publicar pedidos reales todavía.** El archivo App.jsx de ROSITA SISTEMA confirma que el módulo Delivery usa `delivery_customers` y `delivery_orders`, y que cada pedido requiere `customer_id`, `table_number`, `items`, `subtotal`, `payment_method`, `payment_timing`, `payment_status`, `order_status`, `delivery_fee`, `estimated_minutes` y `created_by`. Sin embargo, el archivo disponible no contiene el esquema completo de `delivery_customers`, las políticas RLS ni el UUID del usuario administrador que debe asignarse como `created_by`. Hay que verificar esos datos en Supabase antes de implementar la Edge Function segura. No se debe colocar `service_role` en el navegador.

El pedido debe insertarse con `order_status='pendiente'`, `payment_status='pendiente'`, y pago permitido únicamente por Yape o Plin. La función segura debe validar los importes en servidor, asociar al cliente y guardar en `delivery_orders` para que aparezca en el módulo existente. La dirección y referencia también deben guardarse en el registro del cliente o en campos de entrega compatibles con el esquema real.

## Datos por confirmar antes de producción

- Dirección exacta / cobertura y tarifa de delivery.
- Número oficial de WhatsApp y redes sociales.
- UUID de usuario administrador para `created_by`.
- Columnas obligatorias y políticas RLS actuales de `delivery_customers` y `delivery_orders`.
- Si las opciones de precios de por kilo y porciones siguen vigentes.

Los precios del catálogo fueron tomados de la versión `App.jsx-ROSITA-SISTEMA-LOGO-INTEGRADO(1).jsx` recuperada de la biblioteca. No se inventaron teléfonos, dirección exacta ni tarifa de reparto.
