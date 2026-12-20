import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Sends an email (via Resend) when a new contact_messages row is inserted.
// Invoked by a Postgres trigger (pg_net). Auth: shared secret header
// (verify_jwt is disabled because the DB webhook cannot present a user JWT).
//
// Deployed copy lives in Supabase (Edge Functions → notify-contact); keep this file in sync.
// Function secrets: WEBHOOK_SECRET (same value as Vault secret contact_webhook_secret),
// RESEND_API_KEY, CONTACT_FROM (Nisha Website <noreply@canishasharma.com>), CONTACT_TO.

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  // Custom auth: shared secret between the DB trigger and this function.
  const provided = req.headers.get("x-webhook-secret");
  const expected = Deno.env.get("WEBHOOK_SECRET");
  if (!expected || provided !== expected) {
    return new Response("Unauthorized", { status: 401 });
  }

  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) {
    return new Response("RESEND_API_KEY not configured", { status: 500 });
  }

  const from = Deno.env.get("CONTACT_FROM") ?? "onboarding@resend.dev";
  const to = Deno.env.get("CONTACT_TO") ?? "nishashrm75@gmail.com";

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const name = String(payload.name ?? "");
  const email = String(payload.email ?? "");
  const subject = String(payload.subject ?? "");
  const message = String(payload.message ?? "");

  // Subject lines must be a single line; keep them short enough for the inbox list.
  const oneLine = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 120);

  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const html = `
    <h2>New contact form submission</h2>
    <p><strong>Name:</strong> ${esc(name)}</p>
    <p><strong>Email:</strong> ${esc(email)}</p>
    <p><strong>Subject:</strong> ${esc(subject)}</p>
    <p><strong>Message:</strong></p>
    <p>${esc(message).replace(/\n/g, "<br>")}</p>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      reply_to: email || undefined,
      subject: `New enquiry from ${oneLine(name) || "a website visitor"}: ${oneLine(subject) || "(no subject)"}`,
      html,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error("Resend error", res.status, text);
    return new Response(`Email send failed: ${res.status}`, { status: 502 });
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
