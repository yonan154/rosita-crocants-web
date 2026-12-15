import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

type ProductRule = {
  category: string;
  name: string;
  prices: number[];
};

type RouteQuote = {
  distance_km: number;
  delivery_fee: number;
};

const catalog: ProductRule[] = [
  { category: "Chicharrón", name: "Porciones", prices: [15, 18, 20, 25] },
  { category: "Chicharrón", name: "Por kilo", prices: [30, 60, 90, 120] },
  { category: "Caja china", name: "Porciones", prices: [15, 18, 20, 25] },
  { category: "Caja china", name: "Por kilo", prices: [30, 60, 90, 120] },
  { category: "Panes con chicharrón", name: "Pan con chicharrón", prices: [10, 12, 15] },
  { category: "Chicharrita de chancho", name: "Chicharrita", prices: [10] },
  { category: "Gaseosas", name: "Personal vidrio", prices: [3] },
  { category: "Gaseosas", name: "Gordita", prices: [5] },
  { category: "Gaseosas", name: "1 litro", prices: [8] },
  { category: "Gaseosas", name: "1.5 litros", prices: [10] },
  { category: "Gaseosas", name: "3 litros", prices: [15] },
  { category: "Bebidas naturales", name: "Chicha morada - vaso", prices: [3] },
  { category: "Bebidas naturales", name: "Chicha morada - 1/2 litro", prices: [5] },
  { category: "Bebidas naturales", name: "Chicha morada - 1 litro", prices: [10] },
  { category: "Bebidas naturales", name: "Maracuyá - vaso", prices: [3] },
  { category: "Bebidas naturales", name: "Maracuyá - 1/2 litro", prices: [5] },
  { category: "Bebidas naturales", name: "Maracuyá - 1 litro", prices: [10] },
  { category: "Bebidas calientes", name: "Té", prices: [2.5] },
  { category: "Bebidas calientes", name: "Anís", prices: [2.5] },
  { category: "Bebidas calientes", name: "Manzanilla", prices: [2.5] },
  { category: "Bebidas calientes", name: "Café pasado", prices: [3] },
  { category: "Bebidas calientes", name: "Café con leche", prices: [4] },
  { category: "Jugos", name: "Papaya", prices: [8] },
  { category: "Jugos", name: "Surtido", prices: [8] },
  { category: "Jugos", name: "Piña", prices: [8] },
  { category: "Jugos", name: "Fresa", prices: [8] },
  { category: "Jugos", name: "Especial", prices: [10] },
  { category: "Jugos", name: "Fresa con leche", prices: [12] },
  { category: "Jugos", name: "Plátano con leche", prices: [10] },
  { category: "Bebidas alcohólicas", name: "Cerveza Pilsen", prices: [10] },
  { category: "Bebidas alcohólicas", name: "Cerveza Trigo", prices: [10] },
  { category: "Bebidas alcohólicas", name: "Cerveza Negra", prices: [10] },
  { category: "Adicionales", name: "Tamal de pollo", prices: [7] },
  { category: "Adicionales", name: "Tamal de chancho", prices: [7] },
  { category: "Adicionales", name: "Porción de mote", prices: [5, 10] },
  { category: "Adicionales", name: "Porción de papa", prices: [5, 10] },
  { category: "Adicionales", name: "Porción de camote", prices: [5, 10] },
  { category: "Adicionales", name: "Porción de cancha", prices: [5, 10] },
  { category: "Adicionales", name: "Porción de ensalada", prices: [5, 10] },
  { category: "Adicionales", name: "Porción de pan (2 unidades)", prices: [1] },
];

const json = (body: unknown, status = 200) =>
  Response.json(body, { status });

const cleanText = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function readCoordinates(body: Record<string, unknown>) {
  const lat = body.destination_lat == null ? undefined : Number(body.destination_lat);
  const lng = body.destination_lng == null ? undefined : Number(body.destination_lng);
  const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng) &&
    Math.abs(lat as number) <= 90 && Math.abs(lng as number) <= 180;
  if ((lat !== undefined || lng !== undefined) && !hasCoordinates) {
    throw new Error("Las coordenadas GPS no son válidas.");
  }
  return hasCoordinates ? { latitude: lat as number, longitude: lng as number } : null;
}

async function calculateDeliveryRoute(
  destination: string,
  reference: string,
  coordinates: { latitude: number; longitude: number } | null,
): Promise<RouteQuote> {
  const apiKey = Deno.env.get("GOOGLE_MAPS_API_KEY");
  const originAddress = Deno.env.get("ROSITA_ORIGIN_ADDRESS");
  const ratePerKm = Number(Deno.env.get("DELIVERY_RATE_PER_KM"));
  const minimumFee = Number(Deno.env.get("DELIVERY_MIN_FEE"));

  if (!apiKey || !originAddress || !Number.isFinite(ratePerKm) || ratePerKm <= 0 ||
      !Number.isFinite(minimumFee) || minimumFee < 0) {
    throw new Error("Falta configurar Google Maps, el origen de Rosita o las tarifas en los secretos de Supabase.");
  }

  const destinationText = [destination, reference].filter(Boolean).join(", ");
  if (!coordinates && destinationText.length < 5) {
    throw new Error("Escribe una dirección o comparte tu ubicación actual.");
  }

  const destinationInput = coordinates
    ? { location: { latLng: coordinates } }
    : { address: destinationText };

  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
    },
    body: JSON.stringify({
      origin: { address: originAddress },
      destination: destinationInput,
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      languageCode: "es-PE",
      units: "METRIC",
    }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Google Routes API:", response.status, result);
    throw new Error("No se pudo obtener una ruta válida. Verifica la dirección de destino y la configuración de Google Maps.");
  }

  const meters = Number(result?.routes?.[0]?.distanceMeters);
  if (!Number.isFinite(meters) || meters <= 0) {
    throw new Error("Google Maps no encontró una ruta en carretera para esa ubicación.");
  }

  const distanceKm = meters / 1000;
  const rawFee = Math.max(minimumFee, distanceKm * ratePerKm);
  const deliveryFee = Math.ceil((rawFee - Number.EPSILON) * 100) / 100;
  return {
    distance_km: Number(distanceKm.toFixed(2)),
    delivery_fee: Number(deliveryFee.toFixed(2)),
  };
}

console.info("web-delivery-order started");

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      let quoteRequest = false;
      try {
        if (req.method !== "POST") {
          return json({ ok: false, error: "Método no permitido." }, 405);
        }

        const body = await req.json();
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return json({ ok: false, error: "Solicitud no válida." }, 400);
        }

        quoteRequest = body.action === "quote";
        const coordinates = readCoordinates(body);
        const destination = cleanText(body.destination, 300);
        const reference = cleanText(body.reference, 300);

        // Cotización pública: no crea ni modifica clientes, pedidos o ventas.
        if (quoteRequest) {
          const quote = await calculateDeliveryRoute(destination, reference, coordinates);
          return json({ ok: true, ...quote });
        }

        const customer = body.customer;
        const rawItems = body.items;
        if (!customer || typeof customer !== "object" || Array.isArray(customer)) {
          return json({ ok: false, error: "Faltan los datos del cliente." }, 400);
        }

        const fullName = cleanText(customer.name, 120);
        const phone = cleanText(customer.phone, 9);
        const address = cleanText(customer.address, 300);
        const customerReference = cleanText(customer.reference, 300);

        if (fullName.length < 2) {
          return json({ ok: false, error: "Ingresa el nombre del cliente." }, 400);
        }
        if (!/^[0-9]{9}$/.test(phone)) {
          return json({ ok: false, error: "El celular debe tener 9 dígitos." }, 400);
        }
        if (address.length < 5 && !coordinates) {
          return json({ ok: false, error: "Ingresa una dirección válida o comparte tu ubicación GPS." }, 400);
        }

        const payment = cleanText(body.payment_method ?? customer.payment, 20).toLowerCase();
        const timing = cleanText(body.payment_timing ?? customer.timing, 30).toLowerCase();
        if (!["yape", "plin"].includes(payment)) {
          return json({ ok: false, error: "Solo aceptamos Yape o Plin." }, 400);
        }
        if (!["anticipado", "contraentrega"].includes(timing)) {
          return json({ ok: false, error: "Forma de pago no válida." }, 400);
        }
        if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 40) {
          return json({ ok: false, error: "El pedido no contiene productos válidos." }, 400);
        }

        const validatedItems: Array<{
          name: string; category: string; price: number; quantity: number; weight: string | null;
        }> = [];

        for (const item of rawItems) {
          const category = cleanText(item?.category, 100);
          const name = cleanText(item?.name, 120);
          const price = Number(item?.price);
          const quantity = Number(item?.quantity);
          const weight = cleanText(item?.weight, 40);
          const rule = catalog.find((product) => product.category === category && product.name === name);

          if (!rule || !Number.isFinite(price) || !rule.prices.includes(price) ||
              !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
            return json({
              ok: false,
              error: `Producto, precio o cantidad no válida: ${name || "producto"}.`,
            }, 400);
          }

          validatedItems.push({ name, category, price, quantity, weight: weight || null });
        }

        const subtotal = Math.round(
          validatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100,
        ) / 100;

        // La tarifa se vuelve a calcular en el servidor; nunca se confía en el navegador.
        const routeQuote = await calculateDeliveryRoute(address, customerReference, coordinates);
        const storedReference = [
          customerReference.slice(0, 240),
          coordinates ? `Ubicación GPS: ${coordinates.latitude}, ${coordinates.longitude}` : "",
        ].filter(Boolean).join(" | ").slice(0, 300);

        // Mantener el mismo mecanismo administrativo y las mismas tablas del código actual.
        const db = ctx.supabaseAdmin;
        const { data: existingCustomer, error: searchError } = await db
          .from("delivery_customers")
          .select("id")
          .eq("phone", phone)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (searchError) {
          console.error("Customer lookup:", searchError);
          return json({ ok: false, error: "No se pudieron validar los datos del cliente." }, 500);
        }

        let customerId: string;
        if (existingCustomer?.id) {
          customerId = existingCustomer.id;
          const { error: updateError } = await db
            .from("delivery_customers")
            .update({
              full_name: fullName,
              address,
              reference: storedReference || null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", customerId);
          if (updateError) {
            console.error("Customer update:", updateError);
            return json({ ok: false, error: "No se pudieron actualizar los datos del cliente." }, 500);
          }
        } else {
          const { data: newCustomer, error: insertCustomerError } = await db
            .from("delivery_customers")
            .insert({
              full_name: fullName,
              phone,
              address,
              reference: storedReference || null,
            })
            .select("id")
            .single();
          if (insertCustomerError || !newCustomer) {
            console.error("Customer insert:", insertCustomerError);
            return json({ ok: false, error: "No se pudo registrar al cliente." }, 500);
          }
          customerId = newCustomer.id;
        }

        const { data: order, error: orderError } = await db
          .from("delivery_orders")
          .insert({
            customer_id: customerId,
            items: validatedItems,
            subtotal,
            payment_method: payment,
            payment_timing: timing,
            payment_status: "pendiente",
            order_status: "pendiente",
            delivery_fee: routeQuote.delivery_fee,
            created_by: null,
            sale_id: null,
          })
          .select("id, order_number, subtotal, payment_method, payment_timing, payment_status, order_status")
          .single();

        if (orderError || !order) {
          console.error("Order insert:", orderError);
          return json({ ok: false, error: "No se pudo registrar el pedido." }, 500);
        }

        return json({
          ok: true,
          message: "Pedido recibido correctamente.",
          id: order.id,
          order_number: order.order_number,
          subtotal: order.subtotal,
          distance_km: routeQuote.distance_km,
          delivery_fee: routeQuote.delivery_fee,
          order,
        }, 201);
      } catch (error) {
        console.error("web-delivery-order error:", error);
        const message = error instanceof Error ? error.message : "Ocurrió un error al procesar la solicitud.";
        if (quoteRequest) {
          return json({ ok: false, error: message }, message.includes("Falta configurar") ? 503 : 400);
        }
        return json({ ok: false, error: message || "Ocurrió un error al procesar el pedido." }, 500);
      }
    },
  ),
};
