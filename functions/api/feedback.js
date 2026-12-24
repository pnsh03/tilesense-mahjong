// Cloudflare Pages Function: POST /api/feedback
// Supports persisting feedback to Cloudflare KV (bind `FEEDBACK_KV`) and/or
// pushing instantly to a Feishu/Webhook URL (set `FEEDBACK_WEBHOOK` env var).

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json().catch(() => ({}));
  const content = String(body.content || '').trim();
  if (!content) {
    return Response.json({ error: '请输入建议内容' }, { status: 400 });
  }

  const record = {
    id: Date.now(),
    category: String(body.category || 'other').slice(0, 40),
    categoryLabel: String(body.categoryLabel || '').slice(0, 60),
    nickname: String(body.nickname || '匿名牌友').slice(0, 40),
    content: content.slice(0, 1000),
    rulePack: String(body.rulePack || 'sichuan').slice(0, 20),
    activeTab: String(body.activeTab || 'score').slice(0, 20),
    createdAt: new Date().toISOString(),
  };

  let stored = false;

  if (env.FEEDBACK_KV) {
    await env.FEEDBACK_KV.put(`fb:${record.id}`, JSON.stringify(record));
    stored = true;
  }

  if (env.FEEDBACK_WEBHOOK) {
    try {
      const text = `【TileSense 收到牌友反馈】\n分类：${record.categoryLabel}\n玩法：${record.rulePack} (${record.activeTab})\n称呼：${record.nickname}\n内容：${record.content}`;
      const res = await fetch(env.FEEDBACK_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg_type: 'text', content: { text }, text }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) stored = true;
    } catch {
      // ignore webhook error, fallback UI allows 1-click WeChat copy
    }
  }

  return Response.json({ ok: true, stored });
}
