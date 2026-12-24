import React from 'react';
import { rankOf, suitOf, tileCode } from '../engine/tiles.js';

const KANJI_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONOR_CHARS = ['東', '南', '西', '北', '白', '發', '中'];

// Authentic dot coordinates (viewBox 0 0 44 60) for Pinzu 1p..9p
const PIN_LAYOUTS = {
  1: [[22, 31, 10.5, '#b92b27', true]],
  2: [[22, 19, 6.2, '#1d4f91'], [22, 43, 6.2, '#1d4f91']],
  3: [[13, 16, 5.2, '#1d4f91'], [22, 31, 5.2, '#b92b27'], [31, 46, 5.2, '#146c43']],
  4: [[14, 19, 5.6, '#1d4f91'], [30, 19, 5.6, '#146c43'], [14, 43, 5.6, '#146c43'], [30, 43, 5.6, '#1d4f91']],
  5: [[13, 17, 5, '#1d4f91'], [31, 17, 5, '#146c43'], [22, 31, 5.2, '#b92b27'], [13, 45, 5, '#146c43'], [31, 45, 5, '#1d4f91']],
  6: [[14, 15, 4.7, '#146c43'], [30, 15, 4.7, '#146c43'], [14, 34, 4.7, '#b92b27'], [30, 34, 4.7, '#b92b27'], [14, 47, 4.7, '#b92b27'], [30, 47, 4.7, '#b92b27']],
  7: [[12, 13, 4.2, '#146c43'], [22, 17, 4.2, '#146c43'], [32, 21, 4.2, '#146c43'], [14, 35, 4.5, '#b92b27'], [30, 35, 4.5, '#b92b27'], [14, 47, 4.5, '#b92b27'], [30, 47, 4.5, '#b92b27']],
  8: [[14, 14, 4.2, '#1d4f91'], [30, 14, 4.2, '#1d4f91'], [14, 25, 4.2, '#1d4f91'], [30, 25, 4.2, '#1d4f91'], [14, 37, 4.2, '#1d4f91'], [30, 37, 4.2, '#1d4f91'], [14, 48, 4.2, '#1d4f91'], [30, 48, 4.2, '#1d4f91']],
  9: [[12, 15, 4.1, '#146c43'], [22, 15, 4.1, '#146c43'], [32, 15, 4.1, '#146c43'], [12, 31, 4.1, '#b92b27'], [22, 31, 4.1, '#b92b27'], [32, 31, 4.1, '#b92b27'], [12, 47, 4.1, '#1d4f91'], [22, 47, 4.1, '#1d4f91'], [32, 47, 4.1, '#1d4f91']],
};

function BambooStick({ x, y, h = 15, color = '#146c43' }) {
  return (
    <g>
      <rect x={x - 2.3} y={y} width="4.6" height={h} rx="2.3" fill={color} />
      <line x1={x - 1.2} y1={y + h / 2} x2={x + 1.2} y2={y + h / 2} stroke="#fffdf7" strokeWidth="1.2" />
    </g>
  );
}

function renderSouzu(rank) {
  if (rank === 1) {
    return (
      <g>
        <circle cx="22" cy="31" r="11" fill="#e6f2ec" stroke="#146c43" strokeWidth="1.8" />
        <path d="M16 36 C17 26, 25 22, 29 25 C27 29, 28 35, 22 39 Z" fill="#146c43" />
        <circle cx="24.5" cy="26.5" r="1.4" fill="#b92b27" />
        <path d="M14 42 Q22 38 30 42" stroke="#b92b27" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const sticks = {
    2: [[22, 12, 16, '#146c43'], [22, 34, 16, '#146c43']],
    3: [[22, 12, 15, '#146c43'], [14, 34, 15, '#146c43'], [30, 34, 15, '#146c43']],
    4: [[14, 13, 15, '#146c43'], [30, 13, 15, '#146c43'], [14, 34, 15, '#146c43'], [30, 34, 15, '#146c43']],
    5: [[13, 13, 14, '#146c43'], [31, 13, 14, '#146c43'], [22, 24, 14, '#b92b27'], [13, 36, 14, '#146c43'], [31, 36, 14, '#146c43']],
    6: [[13, 13, 14, '#146c43'], [22, 13, 14, '#146c43'], [31, 13, 14, '#146c43'], [13, 35, 14, '#146c43'], [22, 35, 14, '#146c43'], [31, 35, 14, '#146c43']],
    7: [[22, 9, 12, '#b92b27'], [13, 24, 12, '#146c43'], [22, 24, 12, '#146c43'], [31, 24, 12, '#146c43'], [13, 39, 12, '#146c43'], [22, 39, 12, '#146c43'], [31, 39, 12, '#146c43']],
    8: [[12, 12, 13, '#146c43'], [22, 12, 13, '#146c43'], [32, 12, 13, '#146c43'], [17, 25, 11, '#b92b27'], [27, 25, 11, '#b92b27'], [12, 38, 13, '#146c43'], [22, 38, 13, '#146c43'], [32, 38, 13, '#146c43']],
    9: [[12, 10, 11, '#146c43'], [22, 10, 11, '#b92b27'], [32, 10, 11, '#146c43'], [12, 25, 11, '#146c43'], [22, 25, 11, '#b92b27'], [32, 25, 11, '#146c43'], [12, 40, 11, '#146c43'], [22, 40, 11, '#b92b27'], [32, 40, 11, '#146c43']],
  }[rank];

  return (
    <g>
      {sticks.map(([x, y, h, color], idx) => (
        <BambooStick key={idx} x={x} y={y} h={h} color={color} />
      ))}
    </g>
  );
}

const SIZE_CLASSES = {
  xs: 'w-8 h-11',
  sm: 'w-10 h-14',
  md: 'w-12 h-[66px] sm:w-[52px] sm:h-[72px]',
  lg: 'w-14 h-[78px] sm:w-[60px] sm:h-[84px]',
};

const FLUID_SIZE_CLASSES = {
  xs: 'w-full aspect-[44/60] sm:w-8 sm:h-11 sm:aspect-auto',
  sm: 'w-full aspect-[44/60] sm:w-10 sm:h-14 sm:aspect-auto',
  md: 'w-full aspect-[44/60] sm:w-[52px] sm:h-[72px] sm:aspect-auto',
  lg: 'w-full aspect-[44/60] sm:w-[60px] sm:h-[84px] sm:aspect-auto',
};

export default function MahjongTile({
  tileId,
  size = 'md',
  fluid = false,
  onClick,
  selected = false,
  highlight = '', // 'optimal' | 'wrong' | 'missed' | 'win'
  showCode = true,
  badge = null,
  disabled = false,
}) {
  const suit = suitOf(tileId);
  const rank = rankOf(tileId);
  const code = tileCode(tileId);

  const ringClass =
    highlight === 'optimal'
      ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-[#0c3b2e] -translate-y-1.5'
      : highlight === 'wrong'
        ? 'ring-2 ring-rose-500 ring-offset-2 ring-offset-[#0c3b2e]'
        : highlight === 'missed'
          ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0c3b2e]'
          : highlight === 'win'
            ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0c3b2e] -translate-y-1'
            : selected
              ? 'ring-2 ring-amber-400 -translate-y-1.5 shadow-lg'
              : '';

  const Comp = onClick ? 'button' : 'div';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      title={code}
      data-tile={code}
      className={`relative inline-flex items-center justify-center rounded-lg select-none ${
        fluid ? FLUID_SIZE_CLASSES[size] : SIZE_CLASSES[size]
      } ${
        onClick ? 'mahjong-tile-btn cursor-pointer disabled:cursor-default' : ''
      } ${ringClass}`}
    >
      <svg
        viewBox="0 0 44 60"
        className="w-full h-full drop-shadow-[0_3px_3px_rgba(0,0,0,0.28)]"
        aria-label={code}
      >
        {/* Jade back bevel */}
        <rect x="0.5" y="0.5" width="43" height="59" rx="6.5" fill="#145c46" />
        {/* Ivory front face */}
        <rect x="1.5" y="1" width="41" height="54.5" rx="5.5" fill="#fffdf7" stroke="#ddd5c4" strokeWidth="1" />

        {/* Subtle helper notation in top-left for learners */}
        {showCode && (
          <text
            x="4.5"
            y="9.5"
            fontSize="7.2"
            fontWeight="700"
            fill="#8b8473"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
          >
            {code}
          </text>
        )}

        {/* Suit artwork */}
        {suit === 'm' && (
          <g>
            <text
              x="22"
              y="28"
              textAnchor="middle"
              fontSize="16"
              fontWeight="800"
              fill="#1a2722"
              fontFamily="'PingFang SC','Microsoft YaHei',serif"
            >
              {KANJI_NUMS[rank - 1]}
            </text>
            <text
              x="22"
              y="47"
              textAnchor="middle"
              fontSize="16.5"
              fontWeight="800"
              fill="#b92b27"
              fontFamily="'PingFang SC','Microsoft YaHei',serif"
            >
              萬
            </text>
          </g>
        )}

        {suit === 'p' && (
          <g>
            {PIN_LAYOUTS[rank].map(([cx, cy, r, color, isOne], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r={r} fill={color} />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isOne ? r * 0.52 : r * 0.4}
                  fill="none"
                  stroke="#fffdf7"
                  strokeWidth={isOne ? 1.8 : 1.1}
                />
                {isOne && <circle cx={cx} cy={cy} r="2.2" fill="#fffdf7" />}
              </g>
            ))}
          </g>
        )}

        {suit === 's' && renderSouzu(rank)}

        {suit === 'z' && (
          <g>
            {rank === 5 ? (
              /* White Dragon (Haku) */
              <rect
                x="11"
                y="14"
                width="22"
                height="32"
                rx="3"
                fill="none"
                stroke="#1d4f91"
                strokeWidth="2.4"
              />
            ) : (
              <text
                x="22"
                y="39"
                textAnchor="middle"
                fontSize="24"
                fontWeight="800"
                fill={rank === 6 ? '#146c43' : rank === 7 ? '#b92b27' : '#182620'}
                fontFamily="'PingFang SC','Microsoft YaHei',serif"
              >
                {HONOR_CHARS[rank - 1]}
              </text>
            )}
          </g>
        )}
      </svg>

      {badge && (
        <span className="absolute -top-2 -right-1.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500 text-white shadow">
          {badge}
        </span>
      )}
    </Comp>
  );
}
