import { tileName, tileShortLabel } from './tiles.js';

function shantenLabel(sh, lang) {
  if (sh === -1) return lang === 'zh' ? '已和牌 (Agari)' : 'Complete Hand (Agari)';
  if (sh === 0) return lang === 'zh' ? '听牌 (Tenpai)' : 'Tenpai (0-shanten)';
  return lang === 'zh' ? `${sh} 向听` : `${sh}-shanten`;
}

/**
 * 100% deterministic, zero-hallucination human-language coach explanation.
 * Strictly grounded in the verified output of `analyzeHand14()`.
 * Used directly when no external LLM key is configured, and also serves as the
 * factual anchor passed into the LLM prompt when AI Coach mode is active.
 */
export function buildDeterministicExplanation({ analysis, chosenDiscard, lang = 'en' }) {
  const best = analysis.candidates[0];
  const chosen =
    analysis.candidates.find((c) => c.discard === chosenDiscard) || best;

  const bestName = tileName(best.discard, lang);
  const chosenName = tileName(chosen.discard, lang);
  const bestTilesText = best.ukeireTiles
    .map((u) => `${tileShortLabel(u.tile, lang)}(${u.remaining})`)
    .join(lang === 'zh' ? '、' : ', ');
  const chosenTilesText = chosen.ukeireTiles
    .map((u) => `${tileShortLabel(u.tile, lang)}(${u.remaining})`)
    .join(lang === 'zh' ? '、' : ', ');

  const optimalList = analysis.candidates
    .filter((c) => c.isOptimal)
    .map((c) => tileName(c.discard, lang))
    .join(lang === 'zh' ? ' 或 ' : ' or ');

  if (lang === 'zh') {
    const verdict = chosen.isOptimal
      ? `你的选择【切 ${chosenName}】是纯数学牌效最优解！`
      : chosen.shanten > best.shanten
        ? `你选择了【切 ${chosenName}】，这属于**退向听**（变为 ${shantenLabel(chosen.shanten, 'zh')}），而切【${bestName}】可以保持 ${shantenLabel(best.shanten, 'zh')}。`
        : `你选择了【切 ${chosenName}】（有效进张 ${chosen.ukeireTotal} 枚），比数学最优解【切 ${bestName}】（${best.ukeireTotal} 枚）少了 **${best.ukeireTotal - chosen.ukeireTotal} 枚**有效进张。`;

    const lines = [
      verdict,
      '',
      `1. **核心数学对比（确定性引擎实算）**：`,
      `   - 最优打法：**切 ${optimalList}** → ${shantenLabel(best.shanten, 'zh')}，共 **${best.ukeireTypes} 种 ${best.ukeireTotal} 枚**有效进张${best.waitInfo ? `（${best.waitInfo.labelZh}）` : ''}。`,
      `   - 有效进张明细：${bestTilesText || '无'}。`,
    ];

    if (!chosen.isOptimal) {
      lines.push(
        `   - 你的打法：**切 ${chosenName}** → ${shantenLabel(chosen.shanten, 'zh')}，共 **${chosen.ukeireTypes} 种 ${chosen.ukeireTotal} 枚**有效进张${chosen.waitInfo ? `（${chosen.waitInfo.labelZh}）` : ''}。`
      );
      if (chosenTilesText) {
        lines.push(`   - 你的进张明细：${chosenTilesText}。`);
      }
    }

    const traits = best.hintsZh.length ? best.hintsZh.join('；') : '标准顺子/面子推进路线';
    lines.push(
      '',
      `2. **为什么这样打更好？**`,
      `   - ${best.shanten === 0 ? '在听牌瞬间，听牌总枚数直接决定你的和牌率，好型两面/多面听远胜边张或嵌张。' : '在未听牌阶段，保留连形/两面复合搭子、先切孤张或重叠废牌，能让你更快摸到听牌张。'}`,
      `   - 牌型与役种特征：${traits}。`
    );

    if (!chosen.isOptimal && chosen.hintsZh.length > 0 && chosen.hintsZh.join() !== best.hintsZh.join()) {
      lines.push(
        `   - 实战例外提醒：如果你有意放弃部分速度去追求「${chosen.hintsZh.join(' / ')}」打点，或者场上有他家立直需要切安全牌，则可以根据场况偏离纯牌效。`
      );
    }

    return lines.join('\n');
  }

  // English deterministic explanation
  const verdict = chosen.isOptimal
    ? `Your choice — discarding **${chosenName}** — is mathematically optimal for pure tile efficiency!`
    : chosen.shanten > best.shanten
      ? `Discarding **${chosenName}** steps backward to **${shantenLabel(chosen.shanten, 'en')}**, whereas discarding **${bestName}** keeps you at **${shantenLabel(best.shanten, 'en')}**.`
      : `Discarding **${chosenName}** leaves **${chosen.ukeireTotal} useful tiles**, losing **${best.ukeireTotal - chosen.ukeireTotal} tiles** compared to the optimal cut **${bestName}** (${best.ukeireTotal} tiles).`;

  const lines = [
    verdict,
    '',
    `1. **Verified Engine Math (Zero Guesswork)**:`,
    `   - Optimal cut: **${optimalList}** → ${shantenLabel(best.shanten, 'en')}, **${best.ukeireTotal} tiles (${best.ukeireTypes} types)**${best.waitInfo ? ` · ${best.waitInfo.labelEn}` : ''}.`,
    `   - Useful tiles: ${bestTilesText || 'None'}.`,
  ];

  if (!chosen.isOptimal) {
    lines.push(
      `   - Your cut: **${chosenName}** → ${shantenLabel(chosen.shanten, 'en')}, **${chosen.ukeireTotal} tiles (${chosen.ukeireTypes} types)**${chosen.waitInfo ? ` · ${chosen.waitInfo.labelEn}` : ''}.`
    );
    if (chosenTilesText) {
      lines.push(`   - Your useful tiles: ${chosenTilesText}.`);
    }
  }

  const traits = best.hintsEn.length ? best.hintsEn.join('; ') : 'Standard sequence-building route';
  lines.push(
    '',
    `2. **Why This Discard Wins**:`,
    `   - ${best.shanten === 0 ? 'At Tenpai, raw winning-tile count and open two-sided/multi-sided shapes directly drive win rate.' : 'Before Tenpai, trimming isolated or redundant tiles while preserving connected complexes maximizes your probability of reaching Tenpai first.'}`,
    `   - Shape & Yaku notes: ${traits}.`
  );

  if (!chosen.isOptimal && chosen.hintsEn.length > 0 && chosen.hintsEn.join() !== best.hintsEn.join()) {
    lines.push(
      `   - Practical exception: Deviating from max efficiency can be justified if you specifically aim for (${chosen.hintsEn.join(', ')}) for extra value, or need to fold against an opponent's Riichi.`
    );
  }

  return lines.join('\n');
}
