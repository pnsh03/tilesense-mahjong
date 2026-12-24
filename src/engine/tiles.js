// Canonical 34-tile indexing for Riichi Mahjong:
// 0..8   : 1m..9m (Manzu / Characters / 万)
// 9..17  : 1p..9p (Pinzu / Dots / 筒)
// 18..26 : 1s..9s (Souzu / Bamboos / 索)
// 27..30 : 1z..4z (East, South, West, North / 东南西北)
// 31..33 : 5z..7z (White Haku, Green Hatsu, Red Chun / 白发中)

export const SUIT_NAMES = ['m', 'p', 's', 'z'];
export const TERMINAL_INDICES = [0, 8, 9, 17, 18, 26];
export const HONOR_INDICES = [27, 28, 29, 30, 31, 32, 33];
export const YAOCHUU_INDICES = [...TERMINAL_INDICES, ...HONOR_INDICES];
export const GREEN_INDICES = new Set([19, 20, 21, 23, 25, 32]); // 2s,3s,4s,6s,8s,6z(Hatsu)

const ZH_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const ZH_HONORS = ['东', '南', '西', '北', '白', '发', '中'];
const EN_HONORS = ['East', 'South', 'West', 'North', 'White', 'Green', 'Red'];
const EN_SUIT_LABELS = { m: 'Man', p: 'Pin', s: 'Sou' };
const ZH_SUIT_LABELS = { m: '万', p: '筒', s: '索' };

export function suitOf(id) {
  if (id < 9) return 'm';
  if (id < 18) return 'p';
  if (id < 27) return 's';
  return 'z';
}

export function suitIndex(id) {
  return Math.floor(id / 9);
}

export function rankOf(id) {
  return (id % 9) + 1;
}

export function isHonor(id) {
  return id >= 27;
}

export function isSuit(id) {
  return id >= 0 && id < 27;
}

export function isTerminal(id) {
  if (id >= 27) return false;
  const r = id % 9;
  return r === 0 || r === 8;
}

export function isYaochuu(id) {
  return isHonor(id) || isTerminal(id);
}

export function isSimple(id) {
  return isSuit(id) && !isTerminal(id);
}

export function tileCode(id) {
  const s = suitOf(id);
  const r = rankOf(id);
  return `${r}${s}`;
}

export function codeToTileId(code) {
  if (!code || typeof code !== 'string') return -1;
  const m = code.trim().toLowerCase().match(/^([0-9])([mpsz])$/);
  if (!m) return -1;
  let rank = Number(m[1]);
  const suit = m[2];
  if (rank === 0) {
    if (suit === 'z') return -1;
    rank = 5; // red five
  }
  if (suit === 'z') {
    if (rank < 1 || rank > 7) return -1;
    return 27 + (rank - 1);
  }
  if (rank < 1 || rank > 9) return -1;
  const base = suit === 'm' ? 0 : suit === 'p' ? 9 : 18;
  return base + (rank - 1);
}

export function tileName(id, lang = 'en') {
  const s = suitOf(id);
  const r = rankOf(id);
  if (s === 'z') {
    return lang === 'zh' ? ZH_HONORS[r - 1] : `${EN_HONORS[r - 1]} (${r}z)`;
  }
  return lang === 'zh'
    ? `${ZH_NUMS[r - 1]}${ZH_SUIT_LABELS[s]}`
    : `${r} ${EN_SUIT_LABELS[s]} (${r}${s})`;
}

export function tileShortLabel(id, lang = 'en') {
  const s = suitOf(id);
  const r = rankOf(id);
  if (s === 'z') {
    return lang === 'zh' ? ZH_HONORS[r - 1] : EN_HONORS[r - 1][0];
  }
  return lang === 'zh' ? `${r}${ZH_SUIT_LABELS[s]}` : `${r}${s}`;
}

export function createEmptyCounts() {
  return new Array(34).fill(0);
}

export function countsFromTiles(tiles) {
  const counts = createEmptyCounts();
  for (const id of tiles) {
    if (id >= 0 && id < 34) counts[id]++;
  }
  return counts;
}

export function tilesFromCounts(counts) {
  const tiles = [];
  for (let i = 0; i < 34; i++) {
    for (let k = 0; k < counts[i]; k++) tiles.push(i);
  }
  return tiles;
}

export function totalTiles(counts) {
  let sum = 0;
  for (let i = 0; i < 34; i++) sum += counts[i];
  return sum;
}

/**
 * Parse Tenhou-style notation, e.g. "123m456p789s1122z" or "2340m56p" (0 = red five).
 */
export function parseHand(notation) {
  const raw = String(notation || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');

  if (!raw) {
    return { tiles: [], counts: createEmptyCounts(), redFives: 0, error: 'Empty notation' };
  }

  const counts = createEmptyCounts();
  const tiles = [];
  let redFives = 0;
  let digits = [];

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      digits.push(Number(ch));
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      if (digits.length === 0) {
        return { tiles: [], counts: createEmptyCounts(), redFives: 0, error: `Suit '${ch}' missing numbers` };
      }
      const base = ch === 'm' ? 0 : ch === 'p' ? 9 : ch === 's' ? 18 : 27;
      for (const d of digits) {
        if (ch === 'z') {
          if (d < 1 || d > 7) {
            return { tiles: [], counts: createEmptyCounts(), redFives: 0, error: `Invalid honor tile ${d}z (must be 1z-7z)` };
          }
          const id = base + (d - 1);
          counts[id]++;
          tiles.push(id);
        } else {
          if (d === 0) {
            redFives++;
            const id = base + 4;
            counts[id]++;
            tiles.push(id);
          } else {
            const id = base + (d - 1);
            counts[id]++;
            tiles.push(id);
          }
        }
      }
      digits = [];
    } else {
      return { tiles: [], counts: createEmptyCounts(), redFives: 0, error: `Unexpected character '${ch}'` };
    }
  }

  if (digits.length > 0) {
    return { tiles: [], counts: createEmptyCounts(), redFives: 0, error: 'Trailing digits without suit (m/p/s/z)' };
  }

  for (let i = 0; i < 34; i++) {
    if (counts[i] > 4) {
      return {
        tiles: [],
        counts: createEmptyCounts(),
        redFives: 0,
        error: `More than 4 copies of ${tileCode(i)}`,
      };
    }
  }

  tiles.sort((a, b) => a - b);
  return { tiles, counts, redFives, error: null };
}

export function formatHand(tilesOrCounts) {
  const tiles = tilesOrCounts.length === 34 && tilesOrCounts.every((n) => n >= 0 && n <= 4)
    ? tilesFromCounts(tilesOrCounts)
    : [...tilesOrCounts].sort((a, b) => a - b);

  const buckets = { m: [], p: [], s: [], z: [] };
  for (const id of tiles) {
    buckets[suitOf(id)].push(rankOf(id));
  }
  return SUIT_NAMES.map((s) => (buckets[s].length ? `${buckets[s].join('')}${s}` : '')).join('');
}

export function formatTileList(tiles, lang = 'en') {
  return tiles.map((id) => tileShortLabel(id, lang)).join(lang === 'zh' ? '、' : ', ');
}
