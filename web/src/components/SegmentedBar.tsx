import React from 'react';

interface SegmentedBarProps {
  percent: number; // 0 to 100
  accent?: 'volt' | 'cyan' | 'amber' | 'vermilion';
  segments?: number;
}

export const SegmentedBar: React.FC<SegmentedBarProps> = ({
  percent,
  accent = 'volt',
  segments = 24,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const filledCount = Math.round((clamped / 100) * segments);

  return (
    <div
      className="seg-bar"
      style={{ gridTemplateColumns: `repeat(${segments}, 1fr)` }}
      aria-label={`${Math.round(clamped)}%`}
    >
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          className={`seg-cell ${i < filledCount ? `filled-${accent}` : ''}`}
        />
      ))}
    </div>
  );
};
