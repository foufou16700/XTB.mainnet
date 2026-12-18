export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname === "/api/approve" && request.method === "POST") {
      if (!env.PI_API_KEY) {
        return json({ error: "Missing PI_API_KEY secret on Mainnet Worker" }, 500);
      }
      const body = await request.json().catch(() => ({}));
      const paymentId = body.paymentId;
      if (!paymentId) return json({ error: "paymentId is required" }, 400);

      const res = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/approve`, {
        method: "POST",
        headers: {
          Authorization: `Key ${env.PI_API_KEY}`,
          "Content-Type": "application/json",
        },
      });
      const data = await res.text();
      return new Response(data, { status: res.status, headers: corsHeaders() });
    }

    if (url.pathname === "/api/complete" && request.method === "POST") {
      if (!env.PI_API_KEY) {
        return json({ error: "Missing PI_API_KEY secret on Mainnet Worker" }, 500);
      }
      const body = await request.json().catch(() => ({}));
      const { paymentId, txid } = body;
      if (!paymentId || !txid) {
        return json({ error: "paymentId and txid are required" }, 400);
      }

      const res = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/complete`, {
        method: "POST",
        headers: {
          Authorization: `Key ${env.PI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ txid }),
      });
      const data = await res.text();
      return new Response(data, { status: res.status, headers: corsHeaders() });
    }

    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status !== 404) {
        return assetResponse;
      }
    }

    return new Response("Not Found", { status: 404 });
  },
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders() },
  });
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}
