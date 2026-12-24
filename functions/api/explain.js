// Cloudflare Pages Function: POST /api/explain
// Security: Server key NEVER routes to client-supplied baseUrl (prevents key exfiltration & SSRF).

function isSafeExternalHttpsUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function buildCoachSystemPrompt(lang, rulePack = 'sichuan') {
  if (rulePack === 'sichuan') {
    return `你是 TileSense 四川血战到底麻将教练，只能严格引用下方【确定性引擎实算结果】中的向听数、定缺花色与进张枚数，用 200 字以内大白话讲解，严禁混入日麻术语或编造进张。`;
  }
  if (rulePack === 'guangdong') {
    return `你是 TileSense 广东麻将（鸡平胡/推倒胡）教练，只能严格引用下方【确定性引擎实算结果】用 200 字以内大白话讲解，严禁混入日麻术语或编造进张。`;
  }
  return lang === 'zh'
    ? `你是 TileSense 立直日麻教练，严格基于确定性引擎实算结果用 200 字以内讲解，严禁编造进张。`
    : `You are TileSense, a clear Riichi Mahjong coach. Strictly explain the verified deterministic numbers below in under 150 words.`;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json().catch(() => ({}));
  const {
    lang = 'zh',
    rulePack = 'sichuan',
    handNotation = '',
    context: handCtx = '',
    deterministicText = '',
    mathPayload = '',
    followUp = '',
    apiConfig = {},
  } = body;

  const isByok = Boolean(apiConfig?.apiKey && String(apiConfig.apiKey).trim());
  const apiKey = isByok ? String(apiConfig.apiKey).trim() : (env.LLM_API_KEY || '').trim();

  if (!apiKey) {
    return Response.json({
      mode: 'deterministic',
      text: deterministicText,
      model: 'TileSense Deterministic Engine',
    });
  }

  const rawBaseUrl = isByok
    ? String(apiConfig.baseUrl || 'https://api.deepseek.com/v1').trim()
    : (env.LLM_BASE_URL || 'https://api.deepseek.com/v1').trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const model = isByok
    ? String(apiConfig.model || 'deepseek-chat').trim()
    : (env.LLM_MODEL || 'deepseek-chat').trim();

  if (isByok && !isSafeExternalHttpsUrl(baseUrl)) {
    return Response.json({ error: 'Invalid BYOK HTTPS URL' }, { status: 400 });
  }

  try {
    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;

    const userContent = [
      `规则: ${rulePack}`,
      `手牌: ${handNotation}`,
      handCtx ? `局况: ${handCtx}` : '',
      `确定性引擎实算结果:\n${String(mathPayload).slice(0, 3500)}`,
      followUp ? `玩家追问: ${String(followUp).slice(0, 200)}` : '请清晰讲解这一手的最佳选择。',
    ]
      .filter(Boolean)
      .join('\n\n');

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.25,
        max_tokens: 500,
        messages: [
          { role: 'system', content: buildCoachSystemPrompt(lang, rulePack) },
          { role: 'user', content: userContent },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!resp.ok) {
      return Response.json({ mode: 'deterministic_fallback', text: deterministicText });
    }

    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    return Response.json({
      mode: content ? 'ai_grounded' : 'deterministic_fallback',
      text: content || deterministicText,
      model: data.model || model,
    });
  } catch {
    return Response.json({ mode: 'deterministic_fallback', text: deterministicText });
  }
}
