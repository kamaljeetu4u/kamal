/* =============================================================
   bpharmnotes.com  --  DELIVERY WORKER   (Cloudflare Worker)

   Kaam: payment ko Razorpay se khud verify karke hi PDF deta hai.

   Security ke rules jo ye follow karta hai:
     1. Payment id sirf Razorpay se verify hota hai, bharose par nahi
     2. Sirf "captured" payment chalta hai (authorized ko mana)
     3. Jitna paisa diya, usse mehenga pack nahi mil sakta
     4. Ek payment id ek hi pack se bandh jaata hai -- doosre pack par nahi chalta
     5. Ek payment se gini-chuni baar hi download (MAX_DOWNLOADS)
     6. File ka link kahin nahi banta -- file seedha stream hoti hai
     7. Webhook ka signature constant-time me compare hota hai
     8. Galat-shakal ke payment id Razorpay tak jaate hi nahi

   Secrets (wrangler.toml me NAHI, dashboard me daalne hain):
     RZP_KEY_ID, RZP_KEY_SECRET, RZP_WEBHOOK_SECRET
   Optional var: ALLOW_ORIGIN = "https://bpharmnotes.com"
   ============================================================= */

const PACKS = {
  "sem1-eng":  { price: 199,  file: "Semester1-English.zip",               label: "Semester 1 - English" },
  "sem1-hing": { price: 299,  file: "Semester1-English-Hinglish.zip",      label: "Semester 1 - English + Hinglish" },
  "sem2-eng":  { price: 199,  file: "Semester2-English.zip",               label: "Semester 2 - English" },
  "sem2-hing": { price: 299,  file: "Semester2-English-Hinglish.zip",      label: "Semester 2 - English + Hinglish" },
  "sem3-eng":  { price: 199,  file: "Semester3-English.zip",               label: "Semester 3 - English" },
  "sem3-hing": { price: 299,  file: "Semester3-English-Hinglish.zip",      label: "Semester 3 - English + Hinglish" },
  "sem4-eng":  { price: 199,  file: "Semester4-English.zip",               label: "Semester 4 - English" },
  "sem4-hing": { price: 299,  file: "Semester4-English-Hinglish.zip",      label: "Semester 4 - English + Hinglish" },
  "sem5-eng":  { price: 199,  file: "Semester5-English.zip",               label: "Semester 5 - English" },
  "sem5-hing": { price: 299,  file: "Semester5-English-Hinglish.zip",      label: "Semester 5 - English + Hinglish" },
  "sem6-eng":  { price: 199,  file: "Semester6-English.zip",               label: "Semester 6 - English" },
  "sem6-hing": { price: 299,  file: "Semester6-English-Hinglish.zip",      label: "Semester 6 - English + Hinglish" },
  "sem7-eng":  { price: 199,  file: "Semester7-English.zip",               label: "Semester 7 - English" },
  "sem7-hing": { price: 299,  file: "Semester7-English-Hinglish.zip",      label: "Semester 7 - English + Hinglish" },
  "sem8-eng":  { price: 199,  file: "Semester8-English.zip",               label: "Semester 8 - English" },
  "sem8-hing": { price: 299,  file: "Semester8-English-Hinglish.zip",      label: "Semester 8 - English + Hinglish" },
  "all-eng":   { price: 999,  file: "BPharm-Complete-English.zip",         label: "Poora B.Pharm - English" },
  "all-hing":  { price: 1499, file: "BPharm-Complete-English-Hinglish.zip",label: "Poora B.Pharm - English + Hinglish" }
};

const SUBJECT_PRICE = { eng: 49, hing: 69 };
const SUBJECT_CODE  = /^[A-Z]{2,4}[0-9]{3}[A-Z]{0,2}$/;   // BP404T, KVE301
const PAYMENT_ID    = /^pay_[A-Za-z0-9]{8,32}$/;          // Razorpay ka format
const MAX_DOWNLOADS = 6;
const ORDER_TTL     = 60 * 60 * 24 * 365;

/* ---------- helpers ---------- */

function cors(env) {
  const o = (env && env.ALLOW_ORIGIN) || "*";
  return {
    "Access-Control-Allow-Origin": o,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function json(env, obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...cors(env)
    }
  });
}

/* dono string ek hi lambai ki hon to bhi waqt na batayein */
function sameSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function resolvePack(pack) {
  if (typeof pack !== "string" || pack.length > 40) return null;
  if (Object.prototype.hasOwnProperty.call(PACKS, pack)) return { ...PACKS[pack], key: pack };

  const m = /^sub:([A-Z0-9]{5,10})-(eng|hing)$/.exec(pack);
  if (m && SUBJECT_CODE.test(m[1])) {
    const code = m[1], f = m[2];
    return {
      price: SUBJECT_PRICE[f],
      file: `subjects/${code}-${f === "hing" ? "English-Hinglish" : "English"}.zip`,
      label: `${code} - ${f === "hing" ? "English + Hinglish" : "English"}`,
      key: pack
    };
  }
  return null;
}

/* Razorpay se payment verify karo. Sirf captured chalega. */
async function verifyPayment(env, paymentId) {
  if (!PAYMENT_ID.test(paymentId)) return { ok: false, reason: "bad_payment_id" };

  const auth = btoa(`${env.RZP_KEY_ID}:${env.RZP_KEY_SECRET}`);
  let r;
  try {
    r = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Basic ${auth}` }
    });
  } catch (e) {
    return { ok: false, reason: "gateway_unreachable" };
  }
  if (r.status === 404) return { ok: false, reason: "payment_not_found" };
  if (!r.ok)            return { ok: false, reason: "gateway_error" };

  const p = await r.json();
  if (p.status !== "captured") return { ok: false, reason: "not_captured" };
  return { ok: true, payment: p };
}

/*  Order ko check karo:
    - payment sach me hua
    - utna paisa diya jitna is pack ka hai
    - ye payment id kisi aur pack se bandha hua na ho          */
async function checkOrder(env, pack, pid) {
  const info = resolvePack(pack);
  if (!info) return { ok: false, reason: "unknown_pack", status: 400 };
  if (!pid)  return { ok: false, reason: "no_payment_id", status: 400 };

  const v = await verifyPayment(env, pid);
  if (!v.ok) return { ok: false, reason: v.reason, status: v.reason === "bad_payment_id" ? 400 : 402 };

  const paidPaise = Number(v.payment.amount || 0);
  if (paidPaise + 1 < info.price * 100) {
    return { ok: false, reason: "amount_short", status: 402 };
  }

  /* ek payment -> ek hi pack */
  const bound = await env.ORDERS.get(`p:${pid}`);
  if (bound && bound !== info.key) {
    return { ok: false, reason: "already_used_for_other_pack", status: 409 };
  }

  /* agar Razorpay ke notes me pack likha hai to wahi maano */
  const noted = v.payment.notes && v.payment.notes.pack;
  if (noted && noted !== info.key) {
    return { ok: false, reason: "pack_mismatch", status: 409 };
  }

  const used = parseInt((await env.ORDERS.get(`c:${pid}`)) || "0", 10);
  return { ok: true, info, payment: v.payment, used, bound };
}

/* ---------- worker ---------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(env) });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      return json(env, { ok: true, service: "bpharmnotes delivery" });
    }

    /* ---- thanks page isse poochta hai ---- */
    if (url.pathname === "/check" && request.method === "GET") {
      const res = await checkOrder(env, url.searchParams.get("pack"), url.searchParams.get("payment_id"));
      if (!res.ok) return json(env, { ok: false, reason: res.reason }, res.status || 402);
      return json(env, {
        ok: true,
        label: res.info.label,
        left: Math.max(0, MAX_DOWNLOADS - res.used)
      });
    }

    /* ---- asli download ---- */
    if (url.pathname === "/download" && request.method === "GET") {
      const pack = url.searchParams.get("pack");
      const pid  = url.searchParams.get("payment_id") || url.searchParams.get("razorpay_payment_id");

      const res = await checkOrder(env, pack, pid);
      if (!res.ok) return json(env, { ok: false, reason: res.reason }, res.status || 402);

      if (res.used >= MAX_DOWNLOADS) {
        return json(env, { ok: false, reason: "limit_reached", max: MAX_DOWNLOADS }, 429);
      }

      const obj = await env.FILES.get(res.info.file);
      if (!obj) return json(env, { ok: false, reason: "file_not_ready" }, 503);

      /* pehli baar: payment ko is pack se bandh do */
      if (!res.bound) {
        await env.ORDERS.put(`p:${pid}`, res.info.key, { expirationTtl: ORDER_TTL });
      }
      await env.ORDERS.put(`c:${pid}`, String(res.used + 1), { expirationTtl: ORDER_TTL });
      await env.ORDERS.put(`o:${pid}`, JSON.stringify({
        pack: res.info.key,
        amount: Number(res.payment.amount || 0) / 100,
        contact: res.payment.contact || "",
        email: res.payment.email || "",
        at: new Date().toISOString()
      }), { expirationTtl: ORDER_TTL });

      const name = res.info.file.split("/").pop().replace(/[^A-Za-z0-9._-]/g, "");
      const h = new Headers(cors(env));
      h.set("Content-Type", "application/zip");
      h.set("Content-Disposition", `attachment; filename="${name}"`);
      h.set("Cache-Control", "no-store, private");
      h.set("X-Content-Type-Options", "nosniff");
      if (obj.size) h.set("Content-Length", String(obj.size));
      return new Response(obj.body, { headers: h });
    }

    /* ---- Razorpay webhook: sirf record rakhne ke liye ---- */
    if (url.pathname === "/webhook" && request.method === "POST") {
      const sig  = request.headers.get("x-razorpay-signature") || "";
      const body = await request.text();
      if (body.length > 200000) return json(env, { ok: false }, 413);

      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(env.RZP_WEBHOOK_SECRET || ""),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
      const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, "0")).join("");
      if (!sameSecret(hex, sig)) return json(env, { ok: false, reason: "bad_signature" }, 401);

      try {
        const ev = JSON.parse(body);
        const p  = ev && ev.payload && ev.payload.payment && ev.payload.payment.entity;
        if (p && typeof p.id === "string" && PAYMENT_ID.test(p.id)) {
          await env.ORDERS.put(`w:${p.id}`, JSON.stringify({
            amount: Number(p.amount || 0) / 100,
            contact: p.contact || "",
            email: p.email || "",
            status: p.status || "",
            at: new Date().toISOString()
          }), { expirationTtl: ORDER_TTL });
        }
      } catch (e) { /* chhod do */ }

      return json(env, { ok: true });
    }

    return json(env, { ok: false, reason: "not_found" }, 404);
  }
};
