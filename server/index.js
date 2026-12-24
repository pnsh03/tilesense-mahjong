import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const DATA_DIR = path.join(ROOT, 'data');
const WAITLIST_FILE = path.join(DATA_DIR, 'waitlist.json');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.json');

// Lightweight .env loader
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const PORT = Number(process.env.PORT) || 3460;
const app = express();
app.use(express.json({ limit: '512kb' }));

// Lightweight in-memory IP rate limiter (protects server API key & waitlist spam)
const rateBuckets = new Map();
function checkRateLimit(ip, key, maxHits, windowMs) {
  const now = Date.now();
  const bucketKey = `${key}:${ip}`;
  const list = (rateBuckets.get(bucketKey) || []).filter((t) => now - t < windowMs);
  if (list.length >= maxHits) return false;
  list.push(now);
  rateBuckets.set(bucketKey, list);
  return true;
}

// Validate BYOK URL to prevent SSRF against localhost / private / cloud-metadata networks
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
    return `你是 TileSense 四川血战到底麻将教练，专门用大白话帮牌友解释确定性引擎算出的打法差异。
铁律（绝对不能违背）：
1. 只能严格引用下方【确定性引擎实算结果】中的向听数、定缺花色、进张枚数和牌名，严禁自己重新算牌或编造进张！
2. 严禁混入日本立直麻将术语（如立直、平和、断幺九、役牌等）；只使用四川血战规则（108张无字牌、定缺、花猪、下叫、根、龙七对、清一色、将对）。
3. 分 3 点、200 字以内讲清：① 为什么最优切牌更好；② 牌型原理（两面搭子/清缺门/保根等）；③ 实战例外（比如博大牌清一色/龙七对或残局防花猪）。`;
  }
  if (rulePack === 'guangdong') {
    return `你是 TileSense 广东麻将（鸡平胡/推倒胡）教练，用大白话帮牌友把牌效数据讲清楚。
铁律（绝对不能违背）：
1. 只能严格引用下方【确定性引擎实算结果】中的向听数、进张枚数和牌名，严禁自己重新算牌或编造进张！
2. 严禁混入日本立直麻将术语；只使用广东麻将规则（鸡平胡、推倒胡、混一色、清一色、碰碰胡、七小对、十三幺、自摸买马）。
3. 分 3 点、200 字以内讲清：① 为什么最优切牌更快或更有番型潜力；② 核心牌型结构；③ 实战取舍提醒。`;
  }
  if (lang === 'zh') {
    return `你是 TileSense 立直日麻教练，严格基于下方确定性引擎实算结果用 200 字以内大白话拆解打法，严禁编造进张。`;
  }
  return `You are TileSense, a clear Riichi Mahjong coach. NEVER invent tile counts; strictly explain the verified deterministic engine numbers below in under 150 words.`;
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    hasServerLlm: Boolean(process.env.LLM_API_KEY?.trim()),
  });
});

app.post('/api/explain', async (req, res) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'local';
  if (!checkRateLimit(clientIp, 'explain', 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: '请求过于频繁，请稍后再试' });
  }

  const {
    lang = 'zh',
    rulePack = 'sichuan',
    handNotation = '',
    context = '',
    deterministicText = '',
    mathPayload = '',
    followUp = '',
    apiConfig = {},
  } = req.body || {};

  // Security: Only allow client-supplied baseUrl/model when client ALSO supplies their own API key!
  const isByok = Boolean(apiConfig?.apiKey && String(apiConfig.apiKey).trim());
  const apiKey = isByok ? String(apiConfig.apiKey).trim() : (process.env.LLM_API_KEY || '').trim();

  if (!apiKey) {
    return res.json({
      mode: 'deterministic',
      text: deterministicText,
      model: 'TileSense Deterministic Engine',
    });
  }

  const rawBaseUrl = isByok
    ? String(apiConfig.baseUrl || 'https://api.deepseek.com/v1').trim()
    : (process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1').trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const model = isByok
    ? String(apiConfig.model || 'deepseek-chat').trim()
    : (process.env.LLM_MODEL || 'deepseek-chat').trim();

  if (isByok && !isSafeExternalHttpsUrl(baseUrl)) {
    return res.status(400).json({ error: 'BYOK Base URL 必须是合法的公网 HTTPS 地址' });
  }

  try {
    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;

    const userContent = [
      `规则: ${rulePack}`,
      `手牌: ${handNotation}`,
      context ? `局况: ${context}` : '',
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
      return res.json({
        mode: 'deterministic_fallback',
        text: deterministicText,
      });
    }

    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return res.json({ mode: 'deterministic_fallback', text: deterministicText });
    }

    res.json({
      mode: 'ai_grounded',
      text: content,
      model: data.model || model,
    });
  } catch {
    res.json({
      mode: 'deterministic_fallback',
      text: deterministicText,
    });
  }
});

app.post('/api/waitlist', (req, res) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'local';
  if (!checkRateLimit(clientIp, 'waitlist', 5, 10 * 60 * 1000)) {
    return res.status(429).json({ error: '提交过于频繁，请稍后再试' });
  }

  const { email = '', plan = 'early_bird_6', lang = 'zh', note = '', tab = 'score' } = req.body || {};
  const cleanEmail = String(email).trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: '请输入有效的邮箱地址' });
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  let list = [];
  if (fs.existsSync(WAITLIST_FILE)) {
    try {
      list = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf8'));
      if (!Array.isArray(list)) list = [];
    } catch {
      list = [];
    }
  }

  // Deduplicate by email and cap file growth
  const existingIdx = list.findIndex((item) => item.email === cleanEmail);
  const entry = {
    id: Date.now(),
    email: cleanEmail,
    plan: String(plan).slice(0, 40),
    lang: String(lang).slice(0, 10),
    tab: String(tab).slice(0, 40),
    note: String(note || '').slice(0, 300),
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...entry };
  } else if (list.length < 5000) {
    list.push({ ...entry, createdAt: entry.updatedAt });
  }

  fs.writeFileSync(WAITLIST_FILE, JSON.stringify(list, null, 2), 'utf8');
  res.json({ ok: true, count: list.length });
});

app.get('/api/waitlist/stats', (req, res) => {
  if (!fs.existsSync(WAITLIST_FILE)) return res.json({ count: 0 });
  try {
    const list = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf8'));
    res.json({ count: Array.isArray(list) ? list.length : 0 });
  } catch {
    res.json({ count: 0 });
  }
});

app.post('/api/feedback', (req, res) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'local';
  if (!checkRateLimit(clientIp, 'feedback', 10, 10 * 60 * 1000)) {
    return res.status(429).json({ error: '提交过于频繁，请稍后再试' });
  }

  const { category = 'other', categoryLabel = '', nickname = '', content = '', rulePack = 'sichuan', activeTab = 'score' } = req.body || {};
  const cleanContent = String(content).trim();
  if (!cleanContent) {
    return res.status(400).json({ error: '请输入建议或反馈内容' });
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  let list = [];
  if (fs.existsSync(FEEDBACK_FILE)) {
    try {
      list = JSON.parse(fs.readFileSync(FEEDBACK_FILE, 'utf8'));
      if (!Array.isArray(list)) list = [];
    } catch {
      list = [];
    }
  }

  const record = {
    id: Date.now(),
    category: String(category).slice(0, 40),
    categoryLabel: String(categoryLabel).slice(0, 60),
    nickname: String(nickname || '匿名牌友').slice(0, 40),
    content: cleanContent.slice(0, 1000),
    rulePack: String(rulePack).slice(0, 20),
    activeTab: String(activeTab).slice(0, 20),
    createdAt: new Date().toISOString(),
  };

  if (list.length < 5000) {
    list.unshift(record);
    fs.writeFileSync(FEEDBACK_FILE, JSON.stringify(list, null, 2), 'utf8');
  }

  res.json({ ok: true, stored: true, count: list.length });
});

app.get('/api/feedback/list', (req, res) => {
  if (!fs.existsSync(FEEDBACK_FILE)) return res.json({ items: [] });
  try {
    const items = JSON.parse(fs.readFileSync(FEEDBACK_FILE, 'utf8'));
    res.json({ items: Array.isArray(items) ? items.slice(0, 100) : [] });
  } catch {
    res.json({ items: [] });
  }
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`TileSense running at http://localhost:${PORT}`);
});
