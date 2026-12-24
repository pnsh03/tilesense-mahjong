import React from 'react';

/**
 * Safe lightweight renderer for plain text with **bold** markers and line breaks.
 * Avoids dangerouslySetInnerHTML while keeping Coach text crisp and readable.
 */
export default function CoachText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-sm text-[#24342d] leading-relaxed">
      {lines.map((line, idx) => {
        if (!line.trim()) return <div key={idx} className="h-1" />;
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={idx}>
            {parts.map((part, pIdx) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={pIdx} className="font-bold text-[#0c3b2e]">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <React.Fragment key={pIdx}>{part}</React.Fragment>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}
