/**
 * Sprouttie Subscribe — Cloudflare Worker
 * Deploy at: dash.cloudflare.com → Workers → Create Worker
 * Set secret: BREVO_API_KEY and BREVO_WAITLIST_LIST_ID via wrangler or dashboard
 * Route: sprouttie.com/api/subscribe
 */

const ALLOWED_ORIGINS = [
  "https://www.sprouttie.com",
  "https://sprouttie.com",
  "http://localhost:3000",
];

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin) });
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    let email;
    try {
      const body = await request.json();
      email = (body.email || "").trim().toLowerCase();
    } catch {
      return new Response(JSON.stringify({ message: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    }

    if (!email || !email.includes("@")) {
      return new Response(JSON.stringify({ message: "Valid email required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    }

    const listId = parseInt(env.BREVO_WAITLIST_LIST_ID || "0");

    const res = await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "content-type": "application/json",
        "api-key": env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        email,
        updateEnabled: true,
        listIds: listId ? [listId] : [],
        attributes: { SOURCE: "waitlist_page" },
      }),
    });

    if (res.status === 200 || res.status === 201 || res.status === 204) {
      return new Response(JSON.stringify({ message: "Subscribed" }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    }

    const text = await res.text();
    if (text.toLowerCase().includes("already")) {
      return new Response(JSON.stringify({ message: "Already subscribed" }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    }

    return new Response(JSON.stringify({ message: "Failed", detail: text }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
    });
  },
};
