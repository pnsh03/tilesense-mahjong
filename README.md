# TileSense — Deterministic Riichi Mahjong Trainer & AI Coach

A zero-hallucination Riichi Mahjong training web app (English-first + Simplified Chinese toggle) built on the core principle: **"Deterministic math engine computes every tile; AI only explains WHY in plain language."**

## Features (MVP v1)
1. **Daily WWYD & Tile Efficiency (`每日何切与牌效`)**: 16 verified classic puzzles + daily rotation, exact Shanten & Ukeire ranking table, grounded plain-language coach explainer, and 1-click Reddit/Discord/小红书 share snippet.
2. **Chinitsu Multi-Wait Drill (`清一色多面听`)**: Infinite guaranteed-valid pure-flush generator (Easy 2–3 waits / Medium 4–5 waits / Hard 6–9 waits) + iconic preset library (including Nine Gates / 九莲宝灯), with exact winning hand decompositions for every wait tile.
3. **Closed-Hand Han & Fu Calculator (`算番算点数器`)**: Solves the #1 Western Riichi beginner pain point by itemizing every single point of Fu (Base 20 + Ron/Tsumo + Wait + Pair + Triplets + Rounding) and every triggered Yaku using official Taka-me-dori (highest score) rules.
4. **Free 14-Tile Sandbox (`自由手牌分析`)**: Paste any Tenhou notation (`2345m3456p5678s22z`) or build hands via the visual SVG tile keyboard for instant discard efficiency rankings.

## Local Development & Verification
```powershell
npm install
npm test        # Run deterministic math & rules unit tests
npm run build   # Production build to dist/
npm start       # Start local server at http://localhost:3460
```

## Zero-Cost Deployment to Cloudflare Pages (¥0/month)
1. Push this repo to GitHub.
2. In Cloudflare Dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
3. Build command: `npm run build` | Build output directory: `dist`.
4. Cloudflare automatically picks up `functions/api/explain.js` and `functions/api/waitlist.js`.
5. Optional: Add `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` in Pages **Settings -> Environment variables**, and bind a KV namespace `WAITLIST_KV` to save early-bird leads.
