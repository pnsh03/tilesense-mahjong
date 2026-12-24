// Cloudflare Pages Function: POST /api/waitlist
// Optionally bind a Cloudflare KV namespace named WAITLIST_KV to persist leads in production.

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  const record = {
    email,
    plan: body.plan || 'early_bird_6',
    lang: body.lang || 'en',
    tab: body.tab || 'wwyd',
    note: String(body.note || '').slice(0, 300),
    createdAt: new Date().toISOString(),
  };

  if (env.WAITLIST_KV) {
    const key = `lead:${Date.now()}:${email}`;
    await env.WAITLIST_KV.put(key, JSON.stringify(record));
  }

  return Response.json({ ok: true });
}
