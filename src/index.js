const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      return jsonResponse({
        ok: true,
        hasApiKey: Boolean(env.PI_API_KEY)
      });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method Not Allowed" }, 405);
    }

    if (!env.PI_API_KEY) {
      return jsonResponse({ error: "Missing PI_API_KEY secret in Cloudflare" }, 500);
    }

    const body = await request.json().catch(() => ({}));
    const piHeaders = {
      "Authorization": `Key ${env.PI_API_KEY}`,
      "Content-Type": "application/json"
    };

    try {
      if (url.pathname === "/api/approve") {
        if (!body.paymentId) {
          return jsonResponse({ error: "paymentId is required" }, 400);
        }
        const r = await fetch(`https://api.minepi.com/v2/payments/${body.paymentId}/approve`, {
          method: "POST",
          headers: piHeaders
        });
        const text = await r.text();
        return new Response(text, {
          status: r.status,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS }
        });
      }

      if (url.pathname === "/api/complete") {
        if (!body.paymentId || !body.txid) {
          return jsonResponse({ error: "paymentId and txid are required" }, 400);
        }
        const r = await fetch(`https://api.minepi.com/v2/payments/${body.paymentId}/complete`, {
          method: "POST",
          headers: piHeaders,
          body: JSON.stringify({ txid: body.txid })
        });
        const text = await r.text();
        return new Response(text, {
          status: r.status,
          headers: { "Content-Type": "application/json", ...CORS_HEADERS }
        });
      }

      if (url.pathname === "/api/incomplete") {
        return jsonResponse({ ok: true, received: body.payment || null });
      }

      return jsonResponse({ error: "Not Found", path: url.pathname }, 404);
    } catch (err) {
      return jsonResponse({ error: "Worker fetch error", details: err.message }, 502);
    }
  }
};
