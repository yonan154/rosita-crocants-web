import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const clean = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

// La ubicación de origen y las tarifas se configuran como secretos del servidor.
// No se exponen claves de Google Maps en el navegador.
async function calculateDeliveryRoute(destination: string, reference: string) {
  const apiKey = Deno.env.get("GOOGLE_MAPS_API_KEY");
  const origin = Deno.env.get("ROSITA_ORIGIN_ADDRESS");
  const ratePerKm = Number(Deno.env.get("DELIVERY_RATE_PER_KM"));
  const minimumFee = Number(Deno.env.get("DELIVERY_MIN_FEE"));
  if (!apiKey || !origin || !Number.isFinite(ratePerKm) || ratePerKm <= 0 ||
      !Number.isFinite(minimumFee) || minimumFee < 0) {
    throw new Error("Falta configurar Google Maps, el origen de Rosita o las tarifas por kilómetro en los secretos de Supabase.");
  }
  const destinationText = [destination, reference].filter(Boolean).join(", ");
  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
    },
    body: JSON.stringify({
      origin: { address: origin },
      destination: { address: destinationText },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      languageCode: "es-PE",
      units: "METRIC",
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Google Routes API:", response.status, result);
    throw new Error("No se pudo obtener una ruta válida. Verifica la dirección del cliente.");
  }
  const meters = Number(result?.routes?.[0]?.distanceMeters);
  if (!Number.isFinite(meters) || meters <= 0) {
    throw new Error("Google Maps no encontró una ruta en carretera para esa dirección.");
  }
  const distanceKm = meters / 1000;
  const fee = Math.max(minimumFee, distanceKm * ratePerKm);
  return {
    distance_km: Number(distanceKm.toFixed(2)),
    delivery_fee: Number((Math.ceil(fee * 100) / 100).toFixed(2)),
  };
}

// Precios permitidos: catálogo actualmente incluido en src/main.jsx.
// El subtotal se calcula aquí; no se confía en el importe enviado por el navegador.
const catalog: Record<string, Record<string, number[]>> = {
  "Chicharrón": { "Porciones": [15,18,20,25], "Por kilo": [30,60,90,120] },
  "Caja china": { "Porciones": [15,18,20,25], "Por kilo": [30,60,90,120] },
  "Panes con chicharrón": { "Pan con chicharrón": [10,12,15] },
  "Chicharrita de chancho": { "Chicharrita": [10] },
  "Gaseosas": { "Personal vidrio": [3], "Gordita": [5], "1 litro": [8], "1.5 litros": [10], "3 litros": [15] },
  "Bebidas naturales": {
    "Chicha morada - vaso": [3], "Chicha morada - 1/2 litro": [5], "Chicha morada - 1 litro": [10],
    "Maracuyá - vaso": [3], "Maracuyá - 1/2 litro": [5], "Maracuyá - 1 litro": [10],
  },
  "Bebidas calientes": { "Té": [2.5], "Anís": [2.5], "Manzanilla": [2.5], "Café pasado": [3], "Café con leche": [4] },
  "Jugos": { "Papaya": [8], "Surtido": [8], "Piña": [8], "Fresa": [8], "Especial": [10], "Fresa con leche": [12], "Plátano con leche": [10] },
  "Bebidas alcohólicas": { "Cerveza Pilsen": [10], "Cerveza Trigo": [10], "Cerveza Negra": [10] },
  "Adicionales": {
    "Tamal de pollo": [7], "Tamal de chancho": [7], "Porción de mote": [5,10], "Porción de papa": [5,10],
    "Porción de camote": [5,10], "Porción de cancha": [5,10], "Porción de ensalada": [5,10],
    "Porción de pan (2 unidades)": [1],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Método no permitido." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return reply({ error: "Función no configurada en el servidor." }, 500);

    const body = await req.json();
    if (body?.action === "quote") {
      const destination = clean(body?.destination, 300);
      const reference = clean(body?.reference, 300);
      if (destination.length < 5) return reply({ error: "Ingresa una dirección de entrega válida." }, 400);
      const quote = await calculateDeliveryRoute(destination, reference);
      return reply({ ok: true, ...quote });
    }
    const c = body?.customer ?? {};
    const full_name = clean(c.name, 120);
    const phone = clean(c.phone, 9);
    const address = clean(c.address, 300);
    const reference = clean(c.reference, 300);
    const payment_method = clean(body?.payment_method, 10).toLowerCase();
    const payment_timing = clean(body?.payment_timing, 20).toLowerCase();
    if (full_name.length < 2 || !/^\d{9}$/.test(phone) || address.length < 5)
      return reply({ error: "Verifica nombre, celular de 9 dígitos y dirección." }, 400);
    if (!["yape", "plin"].includes(payment_method))
      return reply({ error: "Solo se aceptan pagos por Yape o Plin." }, 400);
    if (!["anticipado", "contraentrega"].includes(payment_timing))
      return reply({ error: "Momento de pago no válido." }, 400);
    if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 40)
      return reply({ error: "El pedido no contiene productos válidos." }, 400);

    let centsTotal = 0;
    const items = [];
    for (const item of body.items) {
      const category = clean(item?.category, 80);
      const name = clean(item?.name, 120);
      const price = Number(item?.price);
      const quantity = Number(item?.quantity);
      const allowed = catalog[category]?.[name];
      if (!allowed || !Number.isFinite(price) || !allowed.some(p => Math.round(p * 100) === Math.round(price * 100)) ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 50)
        return reply({ error: `Producto, precio o cantidad no válidos: ${name || "producto"}.` }, 400);
      const cents = Math.round(price * 100);
      centsTotal += cents * quantity;
      items.push({ name, category, price: cents / 100, quantity, weight: clean(item?.weight, 40) || null });
    }
    if (centsTotal <= 0 || centsTotal > 2000000) return reply({ error: "Importe fuera del rango permitido." }, 400);

    // Recalcular en el servidor al registrar: nunca confiar en la tarifa enviada por el navegador.
    const routeQuote = await calculateDeliveryRoute(address, reference);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: found, error: findError } = await db.from("delivery_customers")
      .select("id").eq("phone", phone).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (findError) throw findError;

    let customerId = found?.id;
    if (customerId) {
      const { error } = await db.from("delivery_customers").update({
        full_name, address, reference: reference || null, updated_at: new Date().toISOString(),
      }).eq("id", customerId);
      if (error) throw error;
    } else {
      const { data, error } = await db.from("delivery_customers")
        .insert({ full_name, phone, address, reference: reference || null }).select("id").single();
      if (error) throw error;
      customerId = data.id;
    }

    const { data: order, error: orderError } = await db.from("delivery_orders").insert({
      customer_id: customerId, items, subtotal: (centsTotal / 100).toFixed(2),
      payment_method, payment_timing, payment_status: "pendiente", order_status: "pendiente",
      delivery_fee: routeQuote.delivery_fee, created_by: null, sale_id: null,
    }).select("id, order_number, subtotal, order_status, payment_status").single();
    if (orderError) throw orderError;
    return reply({ ok: true, ...order, distance_km: routeQuote.distance_km, delivery_fee: routeQuote.delivery_fee }, 201);
  } catch (error) {
    console.error("web-delivery-order:", error);
    return reply({ error: "No se pudo registrar el pedido. Intenta nuevamente o comunícate con Rosita." }, 500);
  }
});
