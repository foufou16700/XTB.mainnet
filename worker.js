export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method === "POST" && url.pathname === "/approve") {
      try {
        const { paymentId } = await request.json();
        if (!paymentId) {
          return new Response(JSON.stringify({ error: "paymentId is required" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const res = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/approve`, {
          method: "POST",
          headers: { Authorization: `Key ${env.PI_API_KEY}` }
        });
        return new Response(await res.text(), {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }

    if (request.method === "POST" && url.pathname === "/complete") {
      try {
        const { paymentId, txid } = await request.json();
        if (!paymentId || !txid) {
          return new Response(JSON.stringify({ error: "paymentId and txid are required" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const res = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/complete`, {
          method: "POST",
          headers: {
            Authorization: `Key ${env.PI_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ txid })
        });
        return new Response(await res.text(), {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }

    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>XTB - Pi Testnet</title>
  <script src="https://sdk.minepi.com/pi-sdk.js"></script>
  <style>
    body { font-family: system-ui, sans-serif; background: #140b24; color: #fff; padding: 24px; }
    .card { max-width: 440px; margin: 0 auto; background: #22133d; padding: 20px; border-radius: 16px; }
    button { width: 100%; padding: 12px; margin-top: 10px; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
    .auth { background: #f5b400; color: #140b24; }
    .pay { background: #8b5cf6; color: #fff; }
    pre { background: #0d0718; padding: 12px; border-radius: 10px; overflow: auto; font-size: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <h2>XTB</h2>
    <p>اختبار المصادقة والدفع على Pi Testnet.</p>
    <button class="auth" id="authBtn">تسجيل الدخول عبر Pi</button>
    <button class="pay" id="payBtn" disabled>اختبار دفع (0.01 Pi)</button>
    <pre id="log">في انتظار التفاعل...</pre>
  </div>
  <script>
    const logEl = document.getElementById("log");
    const log = (msg) => { logEl.textContent = typeof msg === "string" ? msg : JSON.stringify(msg, null, 2); };

    Pi.init({ version: "2.0", sandbox: true });

    let currentUser = null;

    document.getElementById("authBtn").onclick = async () => {
      try {
        const auth = await Pi.authenticate(["username", "payments"], (incompletePayment) => {
          log({ incompletePayment });
        });
        currentUser = auth.user;
        document.getElementById("payBtn").disabled = false;
        log({ loggedInAs: currentUser.username });
      } catch (err) {
        log("خطأ في المصادقة: " + err.message);
      }
    };

    document.getElementById("payBtn").onclick = async () => {
      if (!currentUser) return log("سجّل الدخول أولاً.");
      try {
        await Pi.createPayment(
          { amount: 0.01, memo: "XTB Testnet Payment", metadata: { app: "XTB" } },
          {
            onReadyForServerApproval: async (paymentId) => {
              const r = await fetch("/approve", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ paymentId })
              });
              log({ approved: await r.json() });
            },
            onReadyForServerCompletion: async (paymentId, txid) => {
              const r = await fetch("/complete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ paymentId, txid })
              });
              log({ completed: await r.json() });
            },
            onCancel: (paymentId) => log("تم إلغاء الدفع: " + paymentId),
            onError: (error, payment) => log({ error, payment })
          }
        );
      } catch (err) {
        log("خطأ في إنشاء الدفع: " + err.message);
      }
    };
  </script>
</body>
</html>`;

    return new Response(html, {
      headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" }
    });
  }
};
